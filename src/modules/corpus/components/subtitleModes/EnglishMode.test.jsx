// @vitest-environment jsdom
// EnglishMode 组件测试：只渲染英文（中文不出现）、点击行跳句、单词点击取词、
// 虚拟化接线（estimateSize 110）、无字幕空态。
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
import EnglishMode from './EnglishMode.jsx'

const SUBS = [
  { id: 1, start: 0, end: 3, en: 'hello world', zh: '你好世界' },
  { id: 2, start: 3, end: 6, en: 'good morning', zh: '早上好' },
]

let windowEnd

function makeCtx(overrides = {}) {
  return {
    subtitles: SUBS,
    player: { activeId: 1, jumpToCue: vi.fn() },
    posMap: new Map(),
    settings: { posHighlight: false },
    handleWordClick: vi.fn(),
    ...overrides,
  }
}

function renderMode(ctx) {
  useCorpusContext.mockImplementation(() => ctx)
  return render(<EnglishMode />)
}

const rowAt = (container, i) => container.querySelector(`[data-index="${i}"]`)

beforeEach(() => {
  windowEnd = Infinity
  useCorpusContext.mockReset()
  useSubtitleVirtualList.mockReset()
  useSubtitleVirtualList.mockImplementation(({ items }) => ({
    scrollParentRef: { current: null },
    virtualizer: {
      getVirtualItems: () => {
        const end = Math.min(windowEnd, items.length - 1)
        const out = []
        for (let i = 0; i <= end; i++) out.push({ index: i, start: i * 110 })
        return out
      },
      getTotalSize: () => items.length * 110,
    },
    setRowRef: () => () => undefined,
    containerProps: {},
  }))
})

describe('EnglishMode', () => {
  it('只渲染英文与时间范围，中文译文不出现', () => {
    const { container } = renderMode(makeCtx())

    const r0 = rowAt(container, 0)
    expect(r0.textContent).toContain('hello world')
    expect(r0.textContent).toContain('0:00 — 0:03')
    expect(container.textContent).not.toContain('你好世界')
    expect(container.textContent).not.toContain('早上好')
  })

  it('点击行跳转该句；点击单词触发取词回调', () => {
    const ctx = makeCtx()
    const { container } = renderMode(ctx)

    const r1 = rowAt(container, 1)
    fireEvent.click(r1.firstElementChild)
    expect(ctx.player.jumpToCue).toHaveBeenCalledWith(2)

    // ColorizedText 渲染的单词 token（title=小写词形）
    const token = r1.querySelector('[title="good"]')
    fireEvent.click(token)
    expect(ctx.handleWordClick).toHaveBeenCalledWith('good', expect.anything(), expect.anything())
  })

  it('虚拟化接线：estimateSize 110 / items / activeId', () => {
    renderMode(makeCtx())
    expect(useSubtitleVirtualList).toHaveBeenCalledWith(
      expect.objectContaining({ items: SUBS, activeId: 1, estimateSize: 110 })
    )
  })

  it('无字幕时渲染空', () => {
    const { container } = renderMode(makeCtx({ subtitles: [] }))
    expect(container.innerHTML).toBe('')
  })
})
