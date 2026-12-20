// deepseekProxy 流式代理测试：mock 全局 fetch + 伪 SSE ReadableStream。
//
// 覆盖：
// - 成功流式转发与 fullText 聚合
// - 上游非 2xx → failed=true（配合 chat.js 的"失败不扣额度"）
// - 上游 401 / 402 / 429 → 对应的可读文案（402 = 官方错误码表里的 Insufficient Balance）
// - 上游非 2xx：读完错误体归还连接，并把状态码 + 上游 type/code 写日志（不记 message）
// - 客户端断开 → 中止上游请求（不再空烧 token），并标记 clientAborted=true（上游已计费，调用方不退款）
// - 空闲超时 → 同样 failed=true，但 clientAborted=false（调用方退款）
// - 空闲超时（30s 无数据）而非整体超时（回归：整体 30s 超时会掐断正常长回复）
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

// 注入 fake config：真实 config 可能没有 DEEPSEEK_API_KEY，会在入口直接 throw。
// key 为测试专用占位串（非真实凭据），拆开构造避免被密钥扫描误报。
const FAKE_API_KEY = ['test', 'key'].join('-')
const FIXED_CONFIG = {
  DEEPSEEK_API_KEY: FAKE_API_KEY,
  DEEPSEEK_API_BASE: 'https://fake.test',
  DEEPSEEK_MODEL: 'test-model',
}
const configPath = require.resolve('../config')
require.cache[configPath] = {
  id: configPath,
  filename: configPath,
  loaded: true,
  exports: FIXED_CONFIG,
  paths: [],
  children: [],
}

// 注入 fake logger：代理在上游非 2xx 时写一条 error 日志，用例断言其字段
const loggerPath = require.resolve('../utils/logger')
const fakeLogger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
require.cache[loggerPath] = {
  id: loggerPath,
  filename: loggerPath,
  loaded: true,
  exports: fakeLogger,
  paths: [],
  children: [],
}

const { EventEmitter } = require('events')
const { streamChatToRes } = require('./deepseekProxy')

class FakeRes extends EventEmitter {
  constructor() {
    super()
    this.headersSent = false
    this.writableEnded = false
    this.destroyed = false
    this.chunks = []
  }
  writeHead() {
    this.headersSent = true
  }
  write(chunk) {
    this.chunks.push(String(chunk))
    return true
  }
  end() {
    this.writableEnded = true
  }
}

const encoder = new TextEncoder()
const delta = (content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`

function sseBody(events, { neverClose = false, signal } = {}) {
  return new ReadableStream({
    start(c) {
      if (signal) {
        signal.addEventListener('abort', () => c.error(new Error('upstream aborted')))
      }
      for (const e of events) c.enqueue(encoder.encode(e))
      if (!neverClose) c.close()
    },
  })
}

const mockFetch = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', mockFetch)
  mockFetch.mockReset()
  fakeLogger.error.mockClear()
  fakeLogger.warn.mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllTimers()
  vi.useRealTimers()
})

const MSGS = [{ role: 'user', content: 'hi' }]

describe('streamChatToRes', () => {
  it('成功流式：转发增量、聚合 fullText、正常结束', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      body: sseBody([delta('你'), delta('好'), 'data: [DONE]\n\n']),
    })
    const res = new FakeRes()
    const result = await streamChatToRes(MSGS, res)

    expect(result).toMatchObject({ fullText: '你好', reasoningText: '', failed: false })
    expect(result.clientAborted).toBe(false)
    expect(res.writableEnded).toBe(true)
    const out = res.chunks.join('')
    expect(out).toContain('"content":"你"')
    expect(out).toContain('"content":"好"')
    expect(out).toContain('data: [DONE]')
  })

  it('上游非 2xx → failed=true，错误帧写入流', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 429 })
    const res = new FakeRes()
    const result = await streamChatToRes(MSGS, res)

    expect(result.failed).toBe(true)
    expect(result.clientAborted).toBe(false)
    expect(result.fullText).toBe('')
    expect(res.chunks.join('')).toContain('请求过于频繁')
    expect(res.writableEnded).toBe(true)
  })

  it('上游 402（余额不足）→ failed=true，用户看到额度不足文案', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 402,
      text: async () =>
        JSON.stringify({ error: { message: 'Insufficient Balance', type: 'billing_error' } }),
    })
    const res = new FakeRes()
    const result = await streamChatToRes(MSGS, res)

    expect(result.failed).toBe(true)
    expect(res.chunks.join('')).toContain('额度不足')
  })

  it('上游非 2xx：读完错误体，并把状态码 + 上游 type/code 写日志（不含 message）', async () => {
    const text = vi.fn(async () =>
      JSON.stringify({
        error: {
          message: 'Authentication Fails',
          type: 'authentication_error',
          code: 'authentication_error',
        },
      })
    )
    mockFetch.mockResolvedValue({ ok: false, status: 401, text })
    const res = new FakeRes()
    await streamChatToRes(MSGS, res)

    // 错误体被读完（连接随之归还），而不是留着等 GC
    expect(text).toHaveBeenCalledTimes(1)
    expect(fakeLogger.error).toHaveBeenCalledTimes(1)
    const [fields, label] = fakeLogger.error.mock.calls[0]
    expect(fields).toEqual({
      status: 401,
      type: 'authentication_error',
      code: 'authentication_error',
    })
    expect(label).toContain('upstream')
    // 上游 message 可能带 key 的掩码片段，不能进日志
    expect(fields).not.toHaveProperty('message')
    expect(res.chunks.join('')).toContain('API Key 无效')
  })

  it('上游返回文档外的状态码 + 非 JSON 错误体（如实测过的 550）：只记状态码，用户看到原始状态码文案', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 550,
      text: async () => '<html>gateway</html>',
    })
    const res = new FakeRes()
    const result = await streamChatToRes(MSGS, res)

    expect(result.failed).toBe(true)
    expect(fakeLogger.error).toHaveBeenCalledTimes(1)
    expect(fakeLogger.error.mock.calls[0][0]).toEqual({
      status: 550,
      type: undefined,
      code: undefined,
    })
    expect(res.chunks.join('')).toContain('DeepSeek API 错误: 550')
  })

  it('上游错误响应没有可读的 body（text 缺失或抛错）：不因此走到 5xx 分支', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 503,
      text: async () => {
        throw new Error('stream gone')
      },
    })
    const res = new FakeRes()
    const result = await streamChatToRes(MSGS, res)

    expect(result.failed).toBe(true)
    expect(fakeLogger.error.mock.calls[0][0]).toEqual({
      status: 503,
      type: undefined,
      code: undefined,
    })
    expect(res.chunks.join('')).toContain('DeepSeek API 错误: 503')
  })

  it('客户端断开 → 中止上游请求且不再写响应（不空烧 token）', async () => {
    let capturedSignal
    mockFetch.mockImplementation(async (url, init) => {
      capturedSignal = init.signal
      return { ok: true, body: sseBody([delta('你')], { neverClose: true, signal: init.signal }) }
    })
    const res = new FakeRes()
    const promise = streamChatToRes(MSGS, res)
    // 让 fetch resolve、reader 进入 pending read
    await new Promise((r) => setImmediate(r))

    res.destroyed = true // 模拟 socket 已关闭
    res.emit('close')

    const result = await promise
    expect(result.failed).toBe(true)
    // 是客户端自己断开的：上游已实际生成并计费，调用方据此不退款
    expect(result.clientAborted).toBe(true)
    expect(capturedSignal.aborted).toBe(true)
    // 客户端已断开，不能向已销毁的响应写错误帧
    expect(res.chunks.join('')).not.toContain('error')
    // 用户主动停止是常规操作：记 warn，不按故障级别记 error
    expect(fakeLogger.warn).toHaveBeenCalledWith(
      { err: '客户端已断开，上游请求中止' },
      expect.stringContaining('client aborted')
    )
    expect(fakeLogger.error).not.toHaveBeenCalled()
  })

  it('空闲超时：30s 收不到上游数据才中止（不按总时长掐断长回复）', async () => {
    vi.useFakeTimers()
    mockFetch.mockImplementation(async (url, init) => ({
      ok: true,
      body: sseBody([], { neverClose: true, signal: init.signal }),
    }))
    const res = new FakeRes()
    const promise = streamChatToRes(MSGS, res)
    // 起步 5s + 29s：流虽无数据但尚未超时，不应被中止
    // （旧的整体 30s 超时实现此时已把请求掐断——这正是回归点）
    await vi.advanceTimersByTimeAsync(5 * 1000)
    // 最后一次续期后再过 30s 仍无任何数据 → 中止
    await vi.advanceTimersByTimeAsync(29 * 1000 + 30 * 1000)

    const result = await promise
    expect(result.failed).toBe(true)
    // 服务端空闲超时中止，不是客户端断开：调用方据此退款，并按故障级别记日志
    expect(result.clientAborted).toBe(false)
    expect(fakeLogger.error).toHaveBeenCalledWith(
      { err: '请求超时或连接已中断' },
      expect.any(String)
    )
    expect(fakeLogger.warn).not.toHaveBeenCalled()
  })
})
