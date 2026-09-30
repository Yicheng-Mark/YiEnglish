// @vitest-environment jsdom
// BilingualMode 组件测试：虚拟化渲染接线、SubtitleCueCard 内容（中英+行号+时间）、
// 音标随 settings.showPhonetic 开关、行点击跳句与单词点击取词、无字幕空态。
// 视频与词典链路与本组件无关：useCorpusContext 与 useSubtitleVirtualList 以 vi.mock
// 替换（假虚拟化器窗口可控，便于断言「窗口外的行不挂载」，同 DictationMode.test 范式）。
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
import BilingualMode from './BilingualMode.jsx'

const SUBS = [
  { id: 1, start: 0, end: 3, en: 'hello world', zh: '你好世界' },
  { id: 2, start: 3, end: 6, en: 'good morning', zh: '早上好' },
  { id: 3, start: 6, end: 9, en: 'see you', zh: '再见' },
]

// 假虚拟化器可见窗口 [0, windowEnd]：默认 Infinity（小列表全渲染），可收窄验证窗口外不挂载
let windowEnd

function makeCtx(overrides = {}) {
  return {
    subtitles: SUBS,
    player: { activeId: 1, jumpToCue: vi.fn() },
    posMap: new Map(),
    wordMap: null,
    settings: { showPhonetic: false, posHighlight: false },
    handleWordClick: vi.fn(),
    ...overrides,
  }
}

function renderMode(ctx) {
  useCorpusContext.mockImplementation(() => ctx)
  return render(<BilingualMode />)
}

const rowAt = (container, i) => container.querySelector(`[data-index="${i}"]`)
const rowEls = (container) => container.querySelectorAll('[data-index]')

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
        for (let i = 0; i <= end; i++) out.push({ index: i, start: i * 120 })
        return out
      },
      getTotalSize: () => items.length * 120,
    },
    setRowRef: () => () => undefined,
    containerProps: {},
  }))
})

describe('BilingualMode', () => {
  it('只挂载虚拟窗口内的行，行按 translateY 绝对定位', () => {
    const subs = Array.from({ length: 120 }, (_, i) => ({
      id: i + 1,
      start: i * 5,
      end: i * 5 + 5,
      en: `row ${i + 1}`,
      zh: `第${i + 1}句`,
    }))
    windowEnd = 4
    const { container } = renderMode(makeCtx({ subtitles: subs }))

    expect([...rowEls(container)]).toHaveLength(5)
    expect(container.textContent).not.toContain('第50句')
    expect(rowAt(container, 3).style.transform).toBe('translateY(360px)')
  })

  it('虚拟化接线：items / activeId / deps 传给 useSubtitleVirtualList', () => {
    renderMode(makeCtx())
    expect(useSubtitleVirtualList).toHaveBeenCalledWith(
      expect.objectContaining({ items: SUBS, activeId: 1 })
    )
  })

  it('行渲染中英文 + 行号 + 时间范围，点击行跳句，点击单词取词', () => {
    const ctx = makeCtx()
    const { container } = renderMode(ctx)

    const r0 = rowAt(container, 0)
    expect(r0.textContent).toContain('hello world')
    expect(r0.textContent).toContain('你好世界')
    expect(r0.textContent).toContain('0:00')
    expect(r0.textContent).toContain('1') // 行号

    // 行点击（SubtitleCueCard 根节点）→ 跳句
    fireEvent.click(r0.firstElementChild)
    expect(ctx.player.jumpToCue).toHaveBeenCalledWith(1)

    // 单词点击（CueTextWithPills 的 token span）→ 取词回调
    const token = [...r0.querySelectorAll('span')].find((s) => s.textContent === 'hello')
    fireEvent.click(token)
    expect(ctx.handleWordClick).toHaveBeenCalledWith('hello', expect.anything(), expect.anything())
  })

  it('音标：showPhonetic 开 + wordMap 就绪时渲染整句音标，关时不渲染', () => {
    const wordMap = new Map([
      ['hello', { name: 'hello', usphone: 'həˈloʊ' }],
      ['world', { name: 'world', usphone: 'wɜːrld' }],
    ])
    const on = renderMode(
      makeCtx({ wordMap, settings: { showPhonetic: true, posHighlight: false } })
    )
    expect(on.container.textContent).toContain('/həˈloʊ wɜːrld/')

    const off = renderMode(
      makeCtx({ wordMap, settings: { showPhonetic: false, posHighlight: false } })
    )
    expect(off.container.textContent).not.toContain('həˈloʊ')
  })

  it('无字幕时渲染空', () => {
    const { container } = renderMode(makeCtx({ subtitles: [] }))
    expect(container.innerHTML).toBe('')
  })
})
