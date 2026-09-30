// @vitest-environment jsdom
// TranslateMode 组件测试：默认只显示中文、'显示英文' 手动揭示、揭示不冒泡触发跳句、
// 活跃句自动揭示、行点击跳句、无字幕空态。
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, fireEvent } from '@testing-library/react'

vi.mock('../../context/CorpusPlayerContext.jsx', () => ({
  useCorpusContext: vi.fn(),
}))

vi.mock('./useSubtitleVirtualList.js', () => ({
  useSubtitleVirtualList: vi.fn(),
}))

import { useCorpusContext } from '../../context/CorpusPlayerContext.jsx'
import { useSubtitleVirtualList } from './useSubtitleVirtualList.js'
import TranslateMode from './TranslateMode.jsx'

const SUBS = [
  { id: 1, start: 0, end: 3, en: 'hello world', zh: '你好世界' },
  { id: 2, start: 3, end: 6, en: 'good morning', zh: '早上好' },
]

function makeCtx(overrides = {}) {
  return {
    subtitles: SUBS,
    player: { activeId: null, jumpToCue: vi.fn() },
    posMap: new Map(),
    settings: { posHighlight: false },
    handleWordClick: vi.fn(),
    ...overrides,
  }
}

function renderMode(ctx) {
  useCorpusContext.mockImplementation(() => ctx)
  return render(<TranslateMode />)
}

const rowAt = (container, i) => container.querySelector(`[data-index="${i}"]`)
const findButton = (root, text) =>
  [...root.querySelectorAll('button')].find((b) => b.textContent === text)

beforeEach(() => {
  useCorpusContext.mockReset()
  useSubtitleVirtualList.mockReset()
  useSubtitleVirtualList.mockImplementation(({ items }) => ({
    scrollParentRef: { current: null },
    virtualizer: {
      getVirtualItems: () => items.map((_, i) => ({ index: i, start: i * 110 })),
      getTotalSize: () => items.length * 110,
    },
    setRowRef: () => () => undefined,
    containerProps: {},
  }))
})

describe('TranslateMode', () => {
  it('默认只显示中文：英文不出现，每行带"显示英文"按钮', () => {
    const { container } = renderMode(makeCtx())

    expect(rowAt(container, 0).textContent).toContain('你好世界')
    expect(rowAt(container, 1).textContent).toContain('早上好')
    expect(container.textContent).not.toContain('hello world')
    expect(container.textContent).not.toContain('good morning')
    expect(findButton(rowAt(container, 0), '显示英文')).toBeTruthy()
    expect(findButton(rowAt(container, 1), '显示英文')).toBeTruthy()
  })

  it('点击"显示英文"揭示该行原文，且不冒泡触发跳句', () => {
    const ctx = makeCtx()
    const { container } = renderMode(ctx)
    const r0 = rowAt(container, 0)

    fireEvent.click(findButton(r0, '显示英文'))
    expect(r0.textContent).toContain('hello world')
    expect(ctx.player.jumpToCue).not.toHaveBeenCalled()
    // 其他行不受影响
    expect(rowAt(container, 1).textContent).not.toContain('good morning')
  })

  it('活跃句自动揭示英文（无需手动点击）', () => {
    const ctx = makeCtx()
    const { container, rerender } = renderMode(ctx)
    expect(rowAt(container, 1).textContent).not.toContain('good morning')

    ctx.player.activeId = 2
    rerender(<TranslateMode />)
    expect(rowAt(container, 1).textContent).toContain('good morning')
  })

  it('点击行跳转该句', () => {
    const ctx = makeCtx()
    const { container } = renderMode(ctx)
    fireEvent.click(rowAt(container, 1).firstElementChild)
    expect(ctx.player.jumpToCue).toHaveBeenCalledWith(2)
  })

  it('无字幕时渲染空', () => {
    const { container } = renderMode(makeCtx({ subtitles: [] }))
    expect(container.innerHTML).toBe('')
  })
})
