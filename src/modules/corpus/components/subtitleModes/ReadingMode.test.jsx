// @vitest-environment jsdom
// ReadingMode 组件测试：长句收起只显示 60 字符预览 + 省略号、展开显示完整中英、
// 展开/收起按钮不冒泡触发跳句、活跃句自动展开、行点击跳句、无字幕空态。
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
import ReadingMode from './ReadingMode.jsx'

const LONG_EN = 'a'.repeat(65) + 'end' // 68 字符 > 60 → 收起时截断
const SUBS = [
  { id: 1, start: 0, end: 3, en: LONG_EN, zh: '长句译文' },
  { id: 2, start: 3, end: 6, en: 'short one', zh: '短句' },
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
  return render(<ReadingMode />)
}

const rowAt = (container, i) => container.querySelector(`[data-index="${i}"]`)
const expandBtn = (row) => row.querySelector('button[aria-label]')

beforeEach(() => {
  useCorpusContext.mockReset()
  useSubtitleVirtualList.mockReset()
  useSubtitleVirtualList.mockImplementation(({ items }) => ({
    scrollParentRef: { current: null },
    virtualizer: {
      getVirtualItems: () => items.map((_, i) => ({ index: i, start: i * 64 })),
      getTotalSize: () => items.length * 64,
    },
    setRowRef: () => () => undefined,
    containerProps: {},
  }))
})

describe('ReadingMode', () => {
  it('长句收起：只显示 60 字符预览 + 省略号，完整句与译文不出现；短句不截断', () => {
    const { container } = renderMode(makeCtx())
    const r0 = rowAt(container, 0)
    const r1 = rowAt(container, 1)

    expect(r0.textContent).toContain('a'.repeat(60))
    expect(r0.textContent).toContain('…')
    expect(r0.textContent).not.toContain('end') // 第 61 字符起被截掉
    expect(r0.textContent).not.toContain('长句译文')

    // 短句（<60 字符）无省略号，完整显示
    expect(r1.textContent).toContain('short one')
    expect(r1.textContent).not.toContain('…')
    expect(r1.textContent).not.toContain('短句')
  })

  it('展开：显示完整英文与译文；再次点击收起；展开按钮不冒泡触发跳句', () => {
    const ctx = makeCtx()
    const { container } = renderMode(ctx)
    const r0 = rowAt(container, 0)
    const btn = expandBtn(r0)

    expect(btn.getAttribute('aria-label')).toBe('展开')
    fireEvent.click(btn)
    // 展开是独立按钮（stopPropagation），不触发跳句
    expect(ctx.player.jumpToCue).not.toHaveBeenCalled()
    expect(r0.textContent).toContain('end') // 完整句出现
    expect(r0.textContent).toContain('长句译文')
    expect(expandBtn(r0).getAttribute('aria-label')).toBe('收起')

    fireEvent.click(expandBtn(r0))
    expect(r0.textContent).not.toContain('end')
    expect(expandBtn(r0).getAttribute('aria-label')).toBe('展开')
  })

  it('活跃句自动展开（无需手动点开）', () => {
    const ctx = makeCtx()
    const { container, rerender } = renderMode(ctx)
    expect(rowAt(container, 0).textContent).not.toContain('长句译文')

    ctx.player.activeId = 1
    rerender(<ReadingMode />)
    expect(rowAt(container, 0).textContent).toContain('长句译文')
    // 非活跃句不受影响，保持收起
    expect(rowAt(container, 1).textContent).not.toContain('短句')
  })

  it('点击行（非按钮区域）跳转该句', () => {
    const ctx = makeCtx()
    const { container } = renderMode(ctx)
    const r1 = rowAt(container, 1)

    // 点击行号 span，事件冒泡到行卡片根节点
    fireEvent.click(r1.querySelector('span'))
    expect(ctx.player.jumpToCue).toHaveBeenCalledWith(2)
  })

  it('无字幕时渲染空', () => {
    const { container } = renderMode(makeCtx({ subtitles: [] }))
    expect(container.innerHTML).toBe('')
  })
})
