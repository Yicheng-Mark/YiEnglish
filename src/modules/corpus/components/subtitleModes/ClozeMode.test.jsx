// @vitest-environment jsdom
// ClozeMode 组件测试：挖空渲染（词性打分确定性选空）、点击空格揭示/隐藏答案、
// 揭示不冒泡触发跳句、行点击跳句、无字幕空态。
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
import ClozeMode from './ClozeMode.jsx'

// 'run'（动词，打分 3）是唯一高分候选词：pickClozeIndices 的 target=1 下
// 无论 rng 种子如何必选 run —— 断言不依赖随机数实现细节
const SUBS = [{ id: 7, start: 0, end: 3, en: 'he will run fast today', zh: '他会跑得很快' }]

function makeCtx(overrides = {}) {
  return {
    subtitles: SUBS,
    player: { activeId: null, jumpToCue: vi.fn() },
    posMap: new Map([['run', 'verb']]),
    settings: { posHighlight: false },
    handleWordClick: vi.fn(),
    ...overrides,
  }
}

function renderMode(ctx) {
  useCorpusContext.mockImplementation(() => ctx)
  return render(<ClozeMode />)
}

const rowAt = (container, i) => container.querySelector(`[data-index="${i}"]`)

beforeEach(() => {
  useCorpusContext.mockReset()
  useSubtitleVirtualList.mockReset()
  useSubtitleVirtualList.mockImplementation(({ items }) => ({
    scrollParentRef: { current: null },
    virtualizer: {
      getVirtualItems: () => items.map((_, i) => ({ index: i, start: i * 130 })),
      getTotalSize: () => items.length * 130,
    },
    setRowRef: () => () => undefined,
    containerProps: {},
  }))
})

describe('ClozeMode', () => {
  it('关键动词被挖空：原文不出现，点击空格揭示，再点隐藏；中文译文保留', () => {
    const ctx = makeCtx()
    const { container } = renderMode(ctx)
    const r0 = rowAt(container, 0)

    // 挖空后该词不显示，其余词与中文正常渲染
    expect(r0.textContent).toContain('he will')
    expect(r0.textContent).toContain('fast today')
    expect(r0.textContent).toContain('他会跑得很快')
    expect(r0.textContent).not.toContain('run')
    expect(r0.querySelectorAll('.corpus-cloze-blank')).toHaveLength(1)

    // 点击空格揭示答案
    const blank = r0.querySelector('.corpus-cloze-blank')
    fireEvent.click(blank)
    expect(r0.textContent).toContain('run')

    // 再次点击重新隐藏
    fireEvent.click(blank)
    expect(r0.textContent).not.toContain('run')
  })

  it('点击空格不冒泡触发跳句；点击行其他区域跳转该句', () => {
    const ctx = makeCtx()
    const { container } = renderMode(ctx)
    const r0 = rowAt(container, 0)

    fireEvent.click(r0.querySelector('.corpus-cloze-blank'))
    expect(ctx.player.jumpToCue).not.toHaveBeenCalled()

    fireEvent.click(r0.firstElementChild)
    expect(ctx.player.jumpToCue).toHaveBeenCalledWith(7)
  })

  it('行号从 1 开始显示', () => {
    const { container } = renderMode(makeCtx())
    expect(rowAt(container, 0).textContent).toContain('1 · 0:00 — 0:03')
  })

  it('无字幕时渲染空', () => {
    const { container } = renderMode(makeCtx({ subtitles: [] }))
    expect(container.innerHTML).toBe('')
  })
})
