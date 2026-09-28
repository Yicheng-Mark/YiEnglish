// @vitest-environment jsdom
// WrongBookModal 组件测试：错题列表渲染（多音标转、错次徽标、词库名）、
// 虚拟化窗口挂载、两步确认删除（切目标重置 / 2s 超时自动复位）、空态与关闭交互。
// errorBook util（内存缓存 + localStorage/IDB 落盘链路）mock 掉，只断言组件行为。
// jsdom 无布局（同 WordListPanel.test）：行（data-index）打桩 92 = estimateSize、
// 滚动容器打桩 600，驱动真实 VirtualList 的窗口计算。
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, fireEvent, screen, act } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  getErrorBook: vi.fn(),
  removeFromErrorBook: vi.fn(),
}))

vi.mock('../utils/errorBook.js', () => ({
  getErrorBook: mocks.getErrorBook,
  removeFromErrorBook: mocks.removeFromErrorBook,
}))

import WrongBookModal from './WrongBookModal'

const ITEM_H = 92
const VIEW_H = 600
const DESC_HEIGHT = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')

const WORDS = [
  { name: 'apple', trans: ['n. 苹果', 'n. 苹果品牌'], wrongCount: 1 },
  { name: 'banana', trans: ['n. 香蕉'], wrongCount: 3, dictName: '中考核心词汇' },
]

function renderModal(overrides = {}) {
  const props = {
    onClose: vi.fn(),
    onWordRemoved: vi.fn(),
    ...overrides,
  }
  return { ...render(<WrongBookModal {...props} />), props }
}

// 每行根节点 class 含 'card'；删除按钮是该行最后一个 button 子节点
const deleteBtnOf = (wordName) =>
  screen.getByText(wordName).closest('.card').querySelector('button')

beforeEach(() => {
  mocks.getErrorBook.mockReset()
  mocks.removeFromErrorBook.mockReset()
  mocks.getErrorBook.mockReturnValue({ words: WORDS })
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get() {
      return this.hasAttribute && this.hasAttribute('data-index') ? ITEM_H : VIEW_H
    },
  })
})

afterEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', DESC_HEIGHT)
})

describe('列表渲染', () => {
  it('渲染错词、数组释义以「；」拼接、错 3 次徽标与词库名；错 1 次不显示徽标；计数为 2', () => {
    const { container } = renderModal()
    expect(screen.getByText('apple')).toBeTruthy()
    expect(screen.getByText('banana')).toBeTruthy()
    expect(screen.getByText('n. 苹果；n. 苹果品牌')).toBeTruthy()
    expect(screen.getByText('错 3 次')).toBeTruthy()
    expect(screen.getByText('中考核心词汇')).toBeTruthy()
    // wrongCount=1 不渲染徽标
    expect(screen.queryByText('错 1 次')).toBeNull()
    // 计数徽标
    expect(container.querySelector('.rounded-full').textContent).toBe('2')
    expect(screen.getByText('开始练习错题')).toBeTruthy()
  })

  it('空错题本：显示「暂无错题」与计数 0，无练习按钮', () => {
    mocks.getErrorBook.mockReturnValue({ words: [] })
    const { container } = renderModal()
    expect(screen.getByText('暂无错题')).toBeTruthy()
    expect(container.querySelector('.rounded-full').textContent).toBe('0')
    expect(screen.queryByText('开始练习错题')).toBeNull()
  })

  it('虚拟化：100 错题只挂载可视窗口附近的行，计数徽标仍为全量数', () => {
    mocks.getErrorBook.mockReturnValue({
      words: Array.from({ length: 100 }, (_, i) => ({
        name: `word-${i}`,
        trans: ['n. 释义'],
        wrongCount: 1,
      })),
    })
    const { container } = renderModal()
    expect(screen.getByText('word-0')).toBeTruthy()
    // 600px 视口 / 92px 行 + overscan 5×2 ≈ 16 行，远端行不挂载
    expect(screen.queryByText('word-99')).toBeNull()
    expect(screen.queryByText('word-40')).toBeNull()
    // 挂载的行数远小于全量
    const rows = container.querySelectorAll('[data-index]')
    expect(rows.length).toBeLessThan(25)
    // 计数徽标是全量数而非窗口数
    expect(container.querySelector('.rounded-full').textContent).toBe('100')
  })
})

describe('两步确认删除', () => {
  it('第一次点击只进入待确认态，第二次点击才真正删除并通知父级', () => {
    const { props } = renderModal()

    fireEvent.click(deleteBtnOf('banana'))
    expect(mocks.removeFromErrorBook).not.toHaveBeenCalled()
    expect(deleteBtnOf('banana').getAttribute('title')).toBe('再次点击确认删除')

    fireEvent.click(deleteBtnOf('banana'))
    expect(mocks.removeFromErrorBook).toHaveBeenCalledWith('banana')
    expect(props.onWordRemoved).toHaveBeenCalledWith('banana')
    // 列表移除该词
    expect(screen.queryByText('banana')).toBeNull()
    expect(screen.getByText('apple')).toBeTruthy()
    expect(screen.queryByText('错 3 次')).toBeNull() // 徽标随词一起消失
  })

  it('切换删除目标重置确认态：先点 apple 再点 banana 两次，删掉的是 banana', () => {
    renderModal()

    fireEvent.click(deleteBtnOf('apple'))
    fireEvent.click(deleteBtnOf('banana')) // 确认态切到 banana，不删除
    expect(mocks.removeFromErrorBook).not.toHaveBeenCalled()

    fireEvent.click(deleteBtnOf('banana'))
    expect(mocks.removeFromErrorBook).toHaveBeenCalledWith('banana')
    expect(mocks.removeFromErrorBook).toHaveBeenCalledTimes(1)
    expect(screen.getByText('apple')).toBeTruthy()
  })

  it('待确认 2s 后自动复位：title 变回「删除」，再点一次不再触发删除', () => {
    vi.useFakeTimers()
    try {
      renderModal()
      fireEvent.click(deleteBtnOf('apple'))
      expect(deleteBtnOf('apple').getAttribute('title')).toBe('再次点击确认删除')

      act(() => {
        vi.advanceTimersByTime(2100)
      })
      expect(deleteBtnOf('apple').getAttribute('title')).toBe('删除')

      fireEvent.click(deleteBtnOf('apple'))
      expect(mocks.removeFromErrorBook).not.toHaveBeenCalled() // 回到第一步
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('关闭与练习入口', () => {
  it('点击遮罩关闭，点击内容区不关闭', () => {
    const { container, props } = renderModal()
    const overlay = container.firstChild
    const content = overlay.firstChild

    fireEvent.click(content)
    expect(props.onClose).not.toHaveBeenCalled()

    fireEvent.click(overlay)
    expect(props.onClose).toHaveBeenCalledTimes(1)
  })

  it('点击「开始练习错题」触发跳转到 /typing/error-book/0（jsdom 不实现导航，仅验证不抛错）', () => {
    // jsdom 对 location.href 赋值会经 virtualConsole 打「Not implemented」错误，静默掉
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      renderModal()
      expect(() => fireEvent.click(screen.getByText('开始练习错题'))).not.toThrow()
    } finally {
      errSpy.mockRestore()
    }
  })
})
