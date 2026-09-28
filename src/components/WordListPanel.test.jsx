// @vitest-environment jsdom
// WordListPanel 组件测试：走真实 VirtualList（@tanstack/react-virtual）虚拟化路径的
// 词表渲染——头部进度、可视窗口挂载、当前词高亮/完成置灰、点击跳词、发音按钮
// （stopPropagation 不触发跳词）、currentIndex 变化触发的居中滚动。
// jsdom 无布局：行（data-index）打桩 60 = estimateSize，滚动容器打桩 600；
// scrollHeight 打桩撑开钳制上界；Element.prototype.scrollTo 用 vi.fn 记录滚动调用。
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, fireEvent, screen } from '@testing-library/react'
import WordListPanel from './WordListPanel'

const ITEM_H = 60
const VIEW_H = 600

const DESC_HEIGHT = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get() {
      return this.hasAttribute && this.hasAttribute('data-index') ? ITEM_H : VIEW_H
    },
  })
  Element.prototype.scrollTo = vi.fn()
})

afterEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', DESC_HEIGHT)
  delete Element.prototype.scrollTo
})

const WORDS = Array.from({ length: 100 }, (_, i) => ({
  name: `word-${i}`,
  trans: ['n. 释义'],
}))

function renderPanel(overrides = {}) {
  const props = {
    words: WORDS,
    currentIndex: 0,
    onPlaySound: vi.fn(),
    onJumpTo: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  }
  const utils = render(<WordListPanel {...props} />)
  const scrollEl = utils.container.querySelector('.custom-scrollbar')
  if (scrollEl) {
    // 打桩可滚总高，避免居中滚动目标被 maxOffset(=scrollHeight-clientHeight=0) 钳到 0
    Object.defineProperty(scrollEl, 'scrollHeight', { value: 60000, configurable: true })
  }
  return { ...utils, props, scrollEl }
}

// 词行内容挂在 [data-index] 包裹层的第一个子 div 上（WordListItem 根节点）
const itemRow = (container, idx) =>
  container.querySelector(`[data-index="${idx}"]`).firstElementChild

describe('头部与虚拟化渲染', () => {
  it('头部显示进度「1 / 100」与关闭按钮；600px 窗口只挂前段词，远端词不在 DOM', () => {
    const { container, props } = renderPanel()
    expect(screen.getByText('本章单词')).toBeTruthy()
    expect(screen.getByText('1 / 100')).toBeTruthy()
    expect(container.textContent).toContain('word-0')
    expect(container.textContent).not.toContain('word-90')

    fireEvent.click(container.querySelector('.border-b button'))
    expect(props.onClose).toHaveBeenCalledTimes(1)
  })

  it('空词表不渲染任何内容', () => {
    const { container } = renderPanel({ words: [] })
    expect(container.innerHTML).toBe('')
  })
})

describe('当前词高亮与跳词', () => {
  it('currentIndex=3：当前词行高亮（bg-indigo-50），之前的词置灰，之后的词正常', () => {
    const { container } = renderPanel({ currentIndex: 3 })

    const activeRow = itemRow(container, 3)
    expect(activeRow.className).toContain('bg-indigo-50')
    expect(activeRow.textContent).toContain('word-3')

    const doneRow = itemRow(container, 1)
    expect(doneRow.className).toContain('opacity-40')

    const pendingRow = itemRow(container, 5)
    expect(pendingRow.className).not.toContain('opacity-40')
  })

  it('点击词行触发 onJumpTo(idx)', () => {
    const { container, props } = renderPanel()
    fireEvent.click(itemRow(container, 5))
    expect(props.onJumpTo).toHaveBeenCalledWith(5)
    expect(props.onPlaySound).not.toHaveBeenCalled()
  })

  it('点击发音按钮触发 onPlaySound(词名)，且不冒泡触发跳词', () => {
    const { container, props } = renderPanel()
    const btn = container.querySelector('[data-index="5"] button')
    fireEvent.click(btn)
    expect(props.onPlaySound).toHaveBeenCalledWith('word-5')
    expect(props.onJumpTo).not.toHaveBeenCalled()
  })
})

describe('currentIndex 变化的居中滚动', () => {
  it('currentIndex 0→50：向虚拟器下发居中滚动（50×60-(600-60)/2=2730，smooth）', () => {
    const { props, rerender } = renderPanel({ currentIndex: 0 })
    Element.prototype.scrollTo.mockClear() // 挂载时对 currentIndex=0 已滚过一次

    rerender(<WordListPanel {...props} currentIndex={50} />)
    expect(Element.prototype.scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ top: 2730, behavior: 'smooth' })
    )
  })
})
