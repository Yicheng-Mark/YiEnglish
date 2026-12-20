const config = require('../config')
const logger = require('../utils/logger')

/**
 * SSE proxy to DeepSeek API.
 * Streams response chunks to the Express response object.
 * Returns a Promise resolving with { fullText, reasoningText, failed, clientAborted }
 * after streaming completes. failed=true 表示上游返回非 2xx 或流式中断
 * （超时/网络错误），调用方不应把这次请求计入用户额度。
 * clientAborted=true 表示中断是客户端自己断开造成的（点「停止」/离开页面）：
 * 上游已实际生成并计费，调用方应照常计入额度。
 */
async function streamChatToRes(apiMessages, res) {
  const apiKey = config.DEEPSEEK_API_KEY
  if (!apiKey) {
    throw new Error('未配置 DEEPSEEK_API_KEY')
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })

  let fullText = ''
  let reasoningText = ''
  let failed = false
  let clientAborted = false
  let clientClosed = false

  // 客户端断开时中止上游请求：不再继续消耗 DeepSeek token
  const controller = new AbortController()
  const onClientClose = () => {
    clientClosed = true
    if (!res.writableEnded) controller.abort()
  }
  res.on('close', onClientClose)

  // 空闲超时：连续 30s 收不到上游数据才判定卡死并中止。
  // 不用整体超时——长回答的正常流式输出总时长可能超过 30s，
  // 整体超时会把正常回复说到一半掐断
  const IDLE_TIMEOUT_MS = 30 * 1000
  let idleTimer = null
  const renewIdleTimer = () => {
    if (idleTimer) clearTimeout(idleTimer)
    idleTimer = setTimeout(() => controller.abort(), IDLE_TIMEOUT_MS)
  }

  try {
    renewIdleTimer()
    const response = await fetch(`${config.DEEPSEEK_API_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: config.DEEPSEEK_MODEL,
        stream: true,
        messages: apiMessages,
      }),
      signal: controller.signal,
    })
    renewIdleTimer()

    if (!response.ok) {
      let errMsg = `DeepSeek API 错误: ${response.status}`
      if (response.status === 401) errMsg = 'API Key 无效'
      if (response.status === 402) errMsg = 'AI 助手服务额度不足，请稍后再试'
      if (response.status === 429) errMsg = '请求过于频繁，请稍后再试'
      // 读出错误体再丢弃：既归还连接（不读不取消的话 undici 连接要等 GC 才归还，持续 429 时会
      // 耗尽 socket），又能把上游给出的原因落进日志——否则线上排障只剩前端气泡里的一串状态码。
      // 只记 error.type / error.code，不记 message：认证失败的 message 里带 key 的掩码片段
      const errBody = (await response.text?.().catch(() => '')) || ''
      let errType
      let errCode
      try {
        ;({ type: errType, code: errCode } = JSON.parse(errBody).error || {})
      } catch {
        // 非 JSON 错误体（网关/代理页等）：只记状态码
      }
      logger.error(
        { status: response.status, type: errType, code: errCode },
        '[DeepSeek] upstream non-2xx'
      )
      res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`)
      res.end()
      return { fullText, reasoningText, failed: true, clientAborted: false }
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      renewIdleTimer()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() // keep incomplete line

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || !trimmed.startsWith('data: ')) continue

        const data = trimmed.slice(6)
        if (data === '[DONE]') {
          res.write('data: [DONE]\n\n')
          continue
        }

        try {
          const parsed = JSON.parse(data)
          const delta = parsed.choices?.[0]?.delta
          if (!delta) continue

          // Forward the SSE event to client
          const forwardDelta = {}
          if (delta.content) {
            fullText += delta.content
            forwardDelta.content = delta.content
          }
          if (delta.reasoning_content) {
            reasoningText += delta.reasoning_content
            forwardDelta.reasoning_content = delta.reasoning_content
          }

          if (Object.keys(forwardDelta).length > 0) {
            res.write(`data: ${JSON.stringify({ choices: [{ delta: forwardDelta }] })}\n\n`)
          }
        } catch {
          // skip malformed JSON
        }
      }
    }

    res.end()
  } catch (err) {
    failed = true
    // 区分两种中止：客户端自己断开（上游已实际生成并计费，调用方不退款）
    // vs 上游 / 网络 / 空闲超时故障（调用方退款）
    clientAborted = clientClosed && controller.signal.aborted
    const msg = clientAborted
      ? '客户端已断开，上游请求中止'
      : controller.signal.aborted
        ? '请求超时或连接已中断'
        : err.message
    if (clientAborted) {
      // 用户点「停止」/离开页面属常规操作，上游请求随之取消：记 warn，不按故障级别记
      logger.warn({ err: msg }, '[DeepSeek] client aborted, upstream request cancelled')
    } else {
      logger.error({ err: msg }, '[DeepSeek Proxy Error]')
    }
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: msg }))
    } else if (!res.writableEnded && !res.destroyed) {
      // 客户端已断开（destroyed）时不再写响应，避免写已关闭的 socket
      res.write(`data: ${JSON.stringify({ error: msg })}\n\n`)
      res.end()
    }
  } finally {
    if (idleTimer) clearTimeout(idleTimer)
    res.off('close', onClientClose)
  }

  return { fullText, reasoningText, failed, clientAborted }
}

module.exports = { streamChatToRes }
