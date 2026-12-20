// @vitest-environment jsdom
// AICircleFloat 冒烟 + 与 WordContext 的联动（AI 助手 2026-12 恢复时补）。
// 网络层全部 mock（chat-engine 整体替换、ai-settings 只替换 fetch*/clearMemory）。
// 验证：
// - 悬浮球渲染；面板默认关闭、点按钮开合；无当前词不显示词徽标
// - 当前词发布到 WordContext → 词徽标显示；切词 → 只重置本地上下文（有在途回复时连重置也跳过），
//   绝不调用服务端清除记忆
// - 面板内快捷提问把当前词拼进 prompt 发给 chat-engine（带 styleKey）
// - 「停止」真正调用 abort（回归：abortRef 存的是 abort 函数本身，旧代码调 .abort()）
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  createChatStream: vi.fn(),
  fetchStyles: vi.fn(),
  fetchChatHistory: vi.fn(),
  fetchChatUsage: vi.fn(),
  clearMemory: vi.fn(),
}))

vi.mock('../../lib/chat-engine', () => ({ createChatStream: mocks.createChatStream }))
vi.mock('../../lib/ai-settings', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchStyles: mocks.fetchStyles,
  fetchChatHistory: mocks.fetchChatHistory,
  fetchChatUsage: mocks.fetchChatUsage,
  clearMemory: mocks.clearMemory,
}))

// jsdom 未实现这两个 DOM API（自动滚动 / 拖拽指针捕获）
window.HTMLElement.prototype.scrollIntoView = vi.fn()
window.HTMLElement.prototype.setPointerCapture = vi.fn()

import AICircleFloat from './AICircleFloat.jsx'
import { WordProvider, useWordContext } from '../../contexts/WordContext.jsx'

// 测试侧拿 WordContext 的 setCurrentWord，模拟 Typing 页发布当前词
const wordCtx = { current: null }
function WordProbe() {
  wordCtx.current = useWordContext()
  return null
}

function renderFloat() {
  return render(
    <MemoryRouter>
      <WordProvider>
        <WordProbe />
        <AICircleFloat />
      </WordProvider>
    </MemoryRouter>
  )
}

function setWord(word) {
  act(() => wordCtx.current.setCurrentWord(word))
}

// 悬浮球按钮：pointerDown + pointerUp（无位移）= 点击开合面板
function clickBall() {
  const ball = screen.getByLabelText('AI助手')
  fireEvent.pointerDown(ball, { pointerId: 1, clientX: 10, clientY: 10 })
  fireEvent.pointerUp(ball, { pointerId: 1, clientX: 10, clientY: 10 })
}

const CAT = { name: 'cat', trans: ['猫'], usphone: 'kæt' }
const DOG = { name: 'dog', trans: ['狗'], usphone: 'dɔːɡ' }

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  mocks.fetchStyles.mockResolvedValue({
    current: { style_key: 'teacher', name: '严肃' },
    all: [],
  })
  mocks.fetchChatHistory.mockResolvedValue([])
  mocks.fetchChatUsage.mockResolvedValue({ status: 'ok', used: 0, limit: 10, remaining: 10 })
  mocks.clearMemory.mockResolvedValue({ success: true })
  mocks.createChatStream.mockReturnValue({ abort: vi.fn() })
})

describe('AICircleFloat', () => {
  it('渲染悬浮球；面板默认关闭，点按钮打开后再点关闭；无当前词不显示词徽标', async () => {
    renderFloat()
    expect(await screen.findByLabelText('AI助手')).toBeTruthy()
    expect(screen.queryByTitle('关闭')).toBeNull()

    act(() => clickBall())
    expect(await screen.findByTitle('关闭')).toBeTruthy()
    expect(screen.getByPlaceholderText('和 严肃 对话...')).toBeTruthy()

    act(() => clickBall())
    expect(screen.queryByTitle('关闭')).toBeNull()
  })

  it('当前词来自 WordContext：发布后显示词徽标，切词后徽标跟随更新', async () => {
    renderFloat()
    await screen.findByLabelText('AI助手')
    expect(screen.queryByText('cat')).toBeNull()

    act(() => setWord(CAT))
    expect(screen.getByText('cat')).toBeTruthy()

    act(() => setWord(DOG))
    expect(screen.getByText('dog')).toBeTruthy()
    expect(screen.queryByText('cat')).toBeNull()
  })

  it('有回复在生成时切词 → 不中止请求、不清面板（回归：服务端对客户端中止不退款，连续切词掐掉回复等于让用户白扣次数）', async () => {
    const abort = vi.fn()
    mocks.createChatStream.mockReturnValue({ abort }) // 不回调 onDone：模拟回复仍在生成
    renderFloat()
    await screen.findByLabelText('AI助手')
    act(() => setWord(CAT))
    act(() => clickBall())

    fireEvent.click(await screen.findByText('解释单词'))
    expect(mocks.createChatStream).toHaveBeenCalledTimes(1)
    expect(screen.getByTitle('停止')).toBeTruthy()

    act(() => setWord(DOG))
    // 面板开着时没有词徽标可查，直接看在途请求与流式态是否原样保留
    expect(abort).not.toHaveBeenCalled()
    expect(screen.getByTitle('停止')).toBeTruthy()
    // clearMemory() 是「清除记忆」的服务端接口（删全部聊天记录 + 长期记忆），切词全程不得调用
    expect(mocks.clearMemory).not.toHaveBeenCalled()
  })

  it('没有在途请求时切词 → 只清空面板的本地消息，不调用服务端清除记忆（回归：归档前每打一个词就删光用户的聊天记录与长期记忆）', async () => {
    const abort = vi.fn()
    mocks.createChatStream.mockImplementation(({ onToken, onDone }) => {
      onToken('猫是一种动物')
      onDone()
      return { abort }
    })
    renderFloat()
    await screen.findByLabelText('AI助手')
    act(() => setWord(CAT))
    act(() => clickBall())

    fireEvent.click(await screen.findByText('解释单词'))
    expect(await screen.findByText('猫是一种动物')).toBeTruthy()
    expect(screen.queryByTitle('停止')).toBeNull()

    act(() => setWord(DOG))
    expect(screen.queryByText('猫是一种动物')).toBeNull()
    expect(abort).not.toHaveBeenCalled()
    expect(mocks.clearMemory).not.toHaveBeenCalled()
  })

  it('面板内快捷提问 → 把当前词拼进 prompt 发给 chat-engine（带 styleKey）', async () => {
    renderFloat()
    await screen.findByLabelText('AI助手')
    act(() => setWord(CAT))
    act(() => clickBall())

    fireEvent.click(await screen.findByText('解释单词'))
    expect(mocks.createChatStream).toHaveBeenCalledTimes(1)
    const arg = mocks.createChatStream.mock.calls[0][0]
    expect(arg.styleKey).toBe('teacher')
    expect(arg.messages).toHaveLength(1)
    expect(arg.messages[0].role).toBe('user')
    expect(arg.messages[0].content).toContain('"cat"')
    expect(arg.messages[0].content).toContain('kæt')
  })

  it('发送后点「停止」→ 调用 abort 并结束流式态（回归：旧代码对 abort 函数调 .abort() 抛 TypeError）', async () => {
    const abort = vi.fn()
    mocks.createChatStream.mockReturnValue({ abort })
    renderFloat()
    await screen.findByLabelText('AI助手')
    act(() => clickBall())

    const input = await screen.findByPlaceholderText('和 严肃 对话...')
    fireEvent.change(input, { target: { value: 'hi' } })
    await act(async () => {
      fireEvent.click(screen.getByTitle('发送'))
    })
    expect(abort).not.toHaveBeenCalled()

    await act(async () => {
      fireEvent.click(screen.getByTitle('停止'))
    })
    expect(abort).toHaveBeenCalledTimes(1)
    expect(screen.getByTitle('发送')).toBeTruthy()
    expect(screen.queryByTitle('停止')).toBeNull()
  })
})
