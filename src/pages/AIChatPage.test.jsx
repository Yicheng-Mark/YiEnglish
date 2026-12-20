// @vitest-environment jsdom
// AIChatPage 对服务端错误体的展示回归（AI 助手 2026-12 恢复时补）。
// 网络层全部 mock（chat-engine 整体替换、ai-settings 只替换三个 fetch*），deriveUsageUI
// 保持真实——输入框禁用/提示文案的派生正是在测对象。验证四件事：
// - onError 收到的 err.message 原样成为一条助手消息（403 / 429×2 / 503 四种错误体）
// - 体验账号（usage 403 TRIAL_FORBIDDEN → forbidden）锁住输入框并提示正式账号功能
// - 429 每日限额（err.isRateLimit）触发 usage 重拉，余量归零后禁用输入
// - 「停止」与卸载都真正中止流（回归：abortRef 存的是 abort 函数本身，旧代码调 .abort()）
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  createChatStream: vi.fn(),
  fetchStyles: vi.fn(),
  fetchChatHistory: vi.fn(),
  fetchChatUsage: vi.fn(),
}))

vi.mock('../lib/chat-engine', () => ({ createChatStream: mocks.createChatStream }))
vi.mock('../lib/ai-settings', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchStyles: mocks.fetchStyles,
  fetchChatHistory: mocks.fetchChatHistory,
  fetchChatUsage: mocks.fetchChatUsage,
}))

// jsdom 未实现 scrollIntoView（页面自动滚到底部会调用）
window.HTMLElement.prototype.scrollIntoView = vi.fn()

import AIChatPage from './AIChatPage.jsx'

const USAGE_OK = { status: 'ok', used: 0, limit: 10, remaining: 10 }

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/ai-assistant']}>
      <AIChatPage />
    </MemoryRouter>
  )
}

// 让 createChatStream 在下一次微任务以给定错误回调 onError，复刻 chat-engine 的非 2xx 路径
function streamFailsWith(err) {
  mocks.createChatStream.mockImplementation(({ onError }) => {
    queueMicrotask(() => onError(err))
    return { abort: vi.fn() }
  })
}

async function send(text) {
  const input = await screen.findByPlaceholderText('和 严肃 对话...')
  fireEvent.change(input, { target: { value: text } })
  // 异步 act：把点击后微任务里触发的 onError（三次 setState）收进 act 作用域
  await act(async () => {
    fireEvent.click(screen.getByTitle('发送'))
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.fetchStyles.mockResolvedValue({
    current: { style_key: 'teacher', name: '严肃' },
    all: [],
  })
  mocks.fetchChatHistory.mockResolvedValue([])
  mocks.fetchChatUsage.mockResolvedValue(USAGE_OK)
})

describe('AIChatPage · 服务端错误体展示', () => {
  it.each([
    ['403 TRIAL_FORBIDDEN', 'AI 助手为正式账号功能，体验期间暂不可用'],
    ['429 DAILY_LIMIT_REACHED', '今日AI助手对话次数已达上限（10次），明天再来吧！'],
    ['429 按 IP 限流（响应体仅 error）', '请求过于频繁，请稍后再试'],
    ['503 AI_NOT_CONFIGURED', 'AI 助手暂未开通，请稍后再试'],
  ])(
    '%s → 服务端 error 文案作为助手消息展示，已发出的用户消息保留',
    async (_label, serverError) => {
      streamFailsWith(new Error(serverError))
      renderPage()
      await send('hi')

      expect(await screen.findByText(serverError)).toBeTruthy()
      expect(screen.getByText('hi')).toBeTruthy()
      // 错误后结束流式态：发送按钮回到「发送」而非「停止」
      expect(screen.getByTitle('发送')).toBeTruthy()
      expect(screen.queryByTitle('停止')).toBeNull()
    }
  )

  it('体验账号（usage 403 TRIAL_FORBIDDEN → forbidden）→ 输入框禁用并提示正式账号功能，不发请求', async () => {
    mocks.fetchChatUsage.mockResolvedValue({ status: 'forbidden' })
    renderPage()

    const input = await screen.findByPlaceholderText('AI 助手为正式账号功能')
    expect(input.disabled).toBe(true)
    expect(screen.getByText('正式账号功能')).toBeTruthy()
    expect(mocks.createChatStream).not.toHaveBeenCalled()
  })

  it('429 每日限额（isRateLimit）→ 重拉 usage，余量归零后禁用输入并提示用完', async () => {
    mocks.fetchChatUsage
      .mockResolvedValueOnce(USAGE_OK)
      .mockResolvedValue({ status: 'ok', used: 10, limit: 10, remaining: 0 })
    const err = new Error('今日AI助手对话次数已达上限（10次），明天再来吧！')
    err.isRateLimit = true
    streamFailsWith(err)
    renderPage()
    await send('hi')

    // 挂载拉 1 次 + isRateLimit 触发重拉 1 次
    await waitFor(() => expect(mocks.fetchChatUsage).toHaveBeenCalledTimes(2))
    await waitFor(() =>
      expect(screen.getByPlaceholderText('今日对话次数已用完').disabled).toBe(true)
    )
    expect(screen.getByText('剩余 0/10 次')).toBeTruthy()
  })

  it('网络层失败（TypeError）→ 转为可读的网络提示而非裸 "Failed to fetch"', async () => {
    streamFailsWith(new TypeError('Failed to fetch'))
    renderPage()
    await send('hi')

    expect(await screen.findByText('网络连接失败，请检查网络后重试')).toBeTruthy()
  })
})

describe('AIChatPage · 中止流（回归：abortRef 存的是 abort 函数本身，旧代码对其调 .abort() 抛 TypeError）', () => {
  it('流式输出中点「停止」→ 调用 abort 并结束流式态', async () => {
    const abort = vi.fn()
    mocks.createChatStream.mockImplementation(() => ({ abort }))
    renderPage()
    await send('hi')
    expect(abort).not.toHaveBeenCalled()

    fireEvent.click(await screen.findByTitle('停止'))
    expect(abort).toHaveBeenCalledTimes(1)
    expect(screen.getByTitle('发送')).toBeTruthy()
    expect(screen.queryByTitle('停止')).toBeNull()
  })

  it('发送后离开页面（卸载）→ 中止进行中的流，清理函数不抛错', async () => {
    const abort = vi.fn()
    mocks.createChatStream.mockImplementation(() => ({ abort }))
    const { unmount } = renderPage()
    await send('hi')
    expect(abort).not.toHaveBeenCalled()

    expect(() => unmount()).not.toThrow()
    expect(abort).toHaveBeenCalledTimes(1)
  })
})
