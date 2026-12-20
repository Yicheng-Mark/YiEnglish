import { apiFetch } from './api'

export function createChatStream({ messages, styleKey, onToken, onReasoning, onDone, onError }) {
  const controller = new AbortController()
  // 区分两种 abort：120s 超时 vs 用户主动点"停止"。
  // 不区分的话用户每次停止都会收到一条假的"请求超时"错误气泡
  let timedOut = false
  const timeout = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, 120000)

  const headers = {
    'Content-Type': 'application/json',
  }

  // 走 lib/api.js 的 apiFetch 而非裸 fetch：access token 30 分钟过期，聊天页常被开着
  // 超过这个窗口再发送，裸 fetch 会拿到 401 → 直接登出；apiFetch 遇 TOKEN_EXPIRED 先
  // 静默刷新再重发本请求（首个请求在 auth 中间件就被拒，未占额度、未落库，重发不会
  // 重复计费）。它只返回 Response 不读 body，SSE 流式读取不受影响；刷新仍失败时由
  // apiFetch 广播 auth:unauthorized 并抛错，与 ai-settings.js 的接口调用同一套语义
  apiFetch('/api/chat', {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({
      messages: messages.filter((m) => m.role !== 'system'),
      styleKey,
    }),
    signal: controller.signal,
  })
    .then(async (res) => {
      clearTimeout(timeout)

      if (!res.ok) {
        const body = await res.text().catch(() => '')
        let errMsg = `请求失败 (${res.status})`
        try {
          const json = JSON.parse(body)
          errMsg = json.error || errMsg
          if (res.status === 429) {
            const err = new Error(errMsg)
            err.isRateLimit = true
            err.used = json.used
            err.limit = json.limit
            throw err
          }
        } catch (e) {
          if (e.isRateLimit) throw e
          /* use default */
        }
        throw new Error(errMsg)
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed || !trimmed.startsWith('data: ')) continue
          const data = trimmed.slice(6)
          if (data === '[DONE]') {
            onDone()
            return
          }

          try {
            const json = JSON.parse(data)

            // Handle error events from backend
            if (json.error) {
              onError(new Error(json.error))
              return
            }

            const delta = json.choices?.[0]?.delta
            if (!delta) continue

            if (delta.reasoning_content) {
              onReasoning(delta.reasoning_content)
            }
            if (delta.content) {
              onToken(delta.content)
            }
          } catch {
            // skip malformed chunks
          }
        }
      }

      onDone()
    })
    .catch((err) => {
      clearTimeout(timeout)
      if (err.name === 'AbortError') {
        // 仅超时中断才提示重试；用户主动停止静默结束（已收到的内容保留）
        if (timedOut) onError(new Error('请求超时，请检查网络后重试'))
        return
      }
      onError(err)
    })

  return {
    abort: () => {
      clearTimeout(timeout)
      controller.abort()
    },
  }
}
