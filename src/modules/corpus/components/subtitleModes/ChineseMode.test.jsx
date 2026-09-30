// @vitest-environment jsdom
// ChineseMode 组件测试：只渲染中文与时间范围（英文不出现）、点击行跳句、
// 活跃行高亮、虚拟化接线（estimateSize 100）、无字幕空态。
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
import ChineseMode from './ChineseMode.jsx'

const SUBS = [
  { id: 1, start: 0, end: 3, en: 'hello world', zh: '你好世界' },
  { id: 2, start: 3, end: 6, en: 'good morning', zh: '早上好' },
  { id: 3, start: 65, end: 68, en: 'see you', zh: '再见' },
]

let windowEnd

function makeCtx(overrides = {}) {
  return {
    subtitles: SUBS,
    player: { activeId: 1, jumpToCue: vi.fn() },
    ...overrides,
  }
}

function renderMode(ctx) {
  useCorpusContext.mockImplementation(() => ctx)
  return render(<ChineseMode />)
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
        for (let i = 0; i <= end; i++) out.push({ index: i, start: i * 100 })
        return out
      },
      getTotalSize: () => items.length * 100,
    },
    setRowRef: () => () => undefined,
    containerProps: {},
  }))
})

describe('ChineseMode', () => {
  it('只渲染中文与时间范围，英文原文不出现', () => {
    const { container } = renderMode(makeCtx())

    const r0 = rowAt(container, 0)
    expect(r0.textContent).toContain('你好世界')
    expect(r0.textContent).toContain('0:00 — 0:03')
    // 中文模式：不得泄漏英文原文
    expect(container.textContent).not.toContain('hello world')
    expect(container.textContent).not.toContain('good morning')
    // 第三句验证分钟进位格式
    expect(rowAt(container, 2).textContent).toContain('1:05 — 1:08')
  })

  it('点击行跳转该句；活跃行带高亮样式，非活跃行没有', () => {
    const ctx = makeCtx()
    const { container } = renderMode(ctx)

    const activeRow = rowAt(container, 0).firstElementChild
    const idleRow = rowAt(container, 1).firstElementChild
    expect(activeRow.className).toContain('bg-primary-soft')
    expect(idleRow.className).not.toContain('bg-primary-soft')

    fireEvent.click(idleRow)
    expect(ctx.player.jumpToCue).toHaveBeenCalledWith(2)
  })

  it('虚拟化接线：estimateSize 100 / items / activeId', () => {
    renderMode(makeCtx())
    expect(useSubtitleVirtualList).toHaveBeenCalledWith(
      expect.objectContaining({ items: SUBS, activeId: 1, estimateSize: 100 })
    )
  })

  it('无字幕时渲染空', () => {
    const { container } = renderMode(makeCtx({ subtitles: [] }))
    expect(container.innerHTML).toBe('')
  })
})
