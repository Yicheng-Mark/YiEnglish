// @vitest-environment jsdom
// VocabCardMode 组件测试：词条渲染（词/释义/词典徽章/计数）、音标开关、
// 难度筛选、点击词条取词、两种空态文案、虚拟化接线（getId 按词形取行 id）。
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
import VocabCardMode from './VocabCardMode.jsx'

const WORDS = [
  {
    word: 'apple',
    wordData: { name: 'apple', usphone: 'ˈæpl', trans: ['[n] 苹果;一种水果'] },
    dictIds: new Set(['cet4']),
    primaryDictId: 'cet4',
  },
  {
    word: 'quantum',
    wordData: { name: 'quantum', usphone: 'ˈkwɑːntəm', trans: ['[n] 量子;量子论'] },
    dictIds: new Set(['postgraduate']),
    primaryDictId: 'postgraduate',
  },
  {
    word: 'harbor',
    wordData: { name: 'harbor', trans: ['[n] 海港;避难所'] },
    dictIds: new Set(['cet6', 'cet6freq']),
    primaryDictId: 'cet6',
  },
]

function makeCtx(overrides = {}) {
  return {
    extractedWords: WORDS,
    handleWordClick: vi.fn(),
    settings: { showPhonetic: true },
    ...overrides,
  }
}

function renderMode(ctx) {
  useCorpusContext.mockImplementation(() => ctx)
  return render(<VocabCardMode />)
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
      getVirtualItems: () => items.map((_, i) => ({ index: i, start: i * 60 })),
      getTotalSize: () => items.length * 60,
    },
    setRowRef: () => () => undefined,
    containerProps: {},
  }))
})

describe('VocabCardMode', () => {
  it('渲染词条：词形 + 首条释义（剥词性前缀）+ 词典徽章 + 计数', () => {
    const { container } = renderMode(makeCtx())

    const r0 = rowAt(container, 0)
    expect(r0.textContent).toContain('apple')
    expect(r0.textContent).toContain('苹果') // '[n] ' 前缀被剥掉
    expect(r0.textContent).toContain('/ˈæpl/') // 音标默认开
    expect(r0.textContent).toContain('四级') // apple 的 cet4 徽章
    expect(rowAt(container, 1).textContent).toContain('考研') // quantum 的 postgraduate 徽章
    expect(container.textContent).toContain('3 条')
  })

  it('音标开关：showPhonetic 关闭时不渲染音标', () => {
    const on = renderMode(makeCtx())
    expect(on.container.textContent).toContain('/ˈæpl/')

    const off = renderMode(makeCtx({ settings: { showPhonetic: false } }))
    expect(off.container.textContent).not.toContain('ˈæpl')
    expect(off.container.textContent).toContain('apple')
  })

  it('点击词条触发取词回调（带词形与元素矩形）', () => {
    const ctx = makeCtx()
    const { container } = renderMode(ctx)
    // 词条行是 button[data-index]
    fireEvent.click(rowAt(container, 0).querySelector('button'))
    expect(ctx.handleWordClick).toHaveBeenCalledWith('apple', expect.anything(), expect.anything())
  })

  it('难度筛选：切到"考研"只剩考研词条，计数同步；切回"全部"恢复', () => {
    const { container } = renderMode(makeCtx())

    fireEvent.click(findButton(container, '考研'))
    expect(container.textContent).toContain('1 条')
    expect(container.textContent).toContain('quantum')
    expect(container.textContent).not.toContain('apple')
    expect(container.textContent).not.toContain('harbor')

    fireEvent.click(findButton(container, '全部'))
    expect(container.textContent).toContain('3 条')
    expect(container.textContent).toContain('apple')
  })

  it('空态：无词条显示"暂无可识别词汇"；筛选无匹配显示筛选提示', () => {
    const empty = renderMode(makeCtx({ extractedWords: [] }))
    expect(empty.container.textContent).toContain('暂无可识别词汇')

    // 词表非空但当前筛选没有匹配
    const noMatch = renderMode(makeCtx({ extractedWords: [WORDS[0]] }))
    fireEvent.click(findButton(noMatch.container, '考研'))
    expect(noMatch.container.textContent).toContain('当前筛选下没有"考研"难度的词汇')
  })

  it('虚拟化接线：estimateSize 60 / overscan 8 / getId 按词形取行 id', () => {
    renderMode(makeCtx())
    expect(useSubtitleVirtualList).toHaveBeenCalledWith(
      expect.objectContaining({ estimateSize: 60, overscan: 8 })
    )
    const { getId } = useSubtitleVirtualList.mock.calls[0][0]
    expect(getId(WORDS[1])).toBe('quantum')
  })
})
