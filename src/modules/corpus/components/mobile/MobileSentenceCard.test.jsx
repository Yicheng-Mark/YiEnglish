// @vitest-environment jsdom
// MobileSentenceCard（移动端字幕卡）测试：bilingual/english/chinese 三种列表模式的
// 内容裁剪与取词、活跃句高亮在间隙期保持、dictation 单句卡（输入重置/答案揭示/
// 播放按钮 seek 视频）、translate 揭示、vocab 筛选与取词、横滑切句手势、空字幕态。
// 视频元素与虚拟化器以 stub/假实现替换（jsdom 无媒体播放与 ResizeObserver 尺寸）；
// useAutoScrollList 走真实实现（scrollIntoView 以原型级 stub 记录）。
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, fireEvent } from '@testing-library/react'

vi.mock('../../context/CorpusPlayerContext.jsx', () => ({
  useCorpusContext: vi.fn(),
}))

vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: vi.fn(),
}))

import { useCorpusContext } from '../../context/CorpusPlayerContext.jsx'
import { useVirtualizer } from '@tanstack/react-virtual'
import MobileSentenceCard from './MobileSentenceCard.jsx'

const SUBS = [
  { id: 1, start: 12.5, end: 15, en: 'hello world', zh: '你好世界' },
  { id: 2, start: 15, end: 18, en: 'good morning', zh: '早上好' },
  { id: 3, start: 18, end: 21, en: 'see you later', zh: '再见' },
]

const WORDS = [
  {
    word: 'apple',
    wordData: { name: 'apple', usphone: 'ˈæpl', trans: ['[n] 苹果'] },
    dictIds: new Set(['cet4']),
    primaryDictId: 'cet4',
  },
  {
    word: 'quantum',
    wordData: { name: 'quantum', trans: ['[n] 量子'] },
    dictIds: new Set(['postgraduate']),
    primaryDictId: 'postgraduate',
  },
]

// 假虚拟化器可见窗口 [0, windowEnd]
let windowEnd

function makeCtx(overrides = {}) {
  return {
    subtitles: SUBS,
    player: {
      activeId: null,
      cueIndex: 1,
      cueTotal: SUBS.length,
      jumpToCue: vi.fn(),
      prevCue: vi.fn(),
      nextCue: vi.fn(),
    },
    posMap: new Map(),
    wordMap: null,
    settings: { posHighlight: false, showPhonetic: false },
    handleWordClick: vi.fn(),
    mode: 'bilingual',
    extractedWords: WORDS,
    ...overrides,
  }
}

// 组件是 memo 的且不订阅真实 context（mock 掉的 hook 无订阅通道）：
// rerender 时翻转 focusMode prop 击穿 memo，让 mock context 的新值生效
let flip = false
function renderCard(ctx) {
  useCorpusContext.mockImplementation(() => ctx)
  const utils = render(<MobileSentenceCard />)
  utils.rerenderCard = () => {
    flip = !flip
    utils.rerender(<MobileSentenceCard focusMode={flip} />)
  }
  return utils
}

const rowAt = (container, i) => container.querySelector(`[data-index="${i}"]`)
const findButton = (root, text) =>
  [...root.querySelectorAll('button')].find((b) => b.textContent === text)

// jsdom 对 TouchEvent 的 touches 初始化不可靠：手工构造 Event 并注入 touches 数组
function fireTouch(el, type, clientX) {
  const ev = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(ev, 'touches', {
    value: clientX == null ? [] : [{ clientX, clientY: 10 }],
  })
  fireEvent(el, ev)
}

beforeEach(() => {
  windowEnd = Infinity
  flip = false
  useCorpusContext.mockReset()
  useVirtualizer.mockReset()
  useVirtualizer.mockImplementation(({ count }) => {
    const end = Math.min(windowEnd, count - 1)
    const items = []
    for (let i = 0; i <= end; i++) items.push({ index: i, start: i * 90 })
    return {
      getVirtualItems: () => items,
      getTotalSize: () => count * 90,
      measureElement: vi.fn(),
      scrollToIndex: vi.fn(),
    }
  })
  // jsdom 无 scrollIntoView：stub 掉真实自动滚动的调用点
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  delete Element.prototype.scrollIntoView
})

describe('列表模式（bilingual / english / chinese）', () => {
  it('bilingual：渲染中英文 + 句进度计数，行点击跳句，点击单词取词', () => {
    const ctx = makeCtx({ player: { ...makeCtx().player, activeId: 1 } })
    const { container } = renderCard(ctx)

    expect(container.textContent).toContain('hello world')
    expect(container.textContent).toContain('你好世界')
    expect(container.textContent).toContain('1 / 3')

    fireEvent.click(rowAt(container, 1))
    expect(ctx.player.jumpToCue).toHaveBeenCalledWith(2)

    const token = rowAt(container, 0).querySelector('[title="hello"]')
    fireEvent.click(token)
    expect(ctx.handleWordClick).toHaveBeenCalledWith('hello', expect.anything(), expect.anything())
  })

  it('english 模式隐藏中文，chinese 模式隐藏英文', () => {
    const en = renderCard(makeCtx({ mode: 'english' }))
    expect(en.container.textContent).toContain('hello world')
    expect(en.container.textContent).not.toContain('你好世界')

    const zh = renderCard(makeCtx({ mode: 'chinese' }))
    expect(zh.container.textContent).not.toContain('hello world')
    expect(zh.container.textContent).toContain('你好世界')
  })

  it('活跃句高亮：间隙期（activeId 置空）保持上一句高亮不跳回第一句', () => {
    const ctx = makeCtx()
    const { container, rerenderCard } = renderCard(ctx)

    // 无 activeId 时兜底高亮第一句
    expect(rowAt(container, 0).className).toContain('mobile-sub-item-active')

    ctx.player.activeId = 2
    rerenderCard()
    expect(rowAt(container, 1).className).toContain('mobile-sub-item-active')
    expect(rowAt(container, 0).className).not.toContain('mobile-sub-item-active')

    // 句间间隙 activeId 变 null：高亮停在句 2，不回退句 1
    ctx.player.activeId = null
    rerenderCard()
    expect(rowAt(container, 1).className).toContain('mobile-sub-item-active')
    expect(rowAt(container, 0).className).not.toContain('mobile-sub-item-active')
  })

  it('虚拟化：窗口外的行不挂载', () => {
    const subs = Array.from({ length: 80 }, (_, i) => ({
      id: i + 1,
      start: i * 3,
      end: i * 3 + 3,
      en: `en row ${i + 1}`,
      zh: `中 ${i + 1}`,
    }))
    windowEnd = 4
    const { container } = renderCard(makeCtx({ subtitles: subs }))
    expect(container.querySelectorAll('[data-index]')).toHaveLength(5)
    expect(container.textContent).not.toContain('中 50')
  })
})

describe('dictation 模式', () => {
  function mountVideoHost() {
    const host = document.createElement('div')
    host.className = 'mobile-corpus-reset'
    const video = document.createElement('video')
    let time = -1
    Object.defineProperty(video, 'currentTime', {
      get: () => time,
      set: (v) => {
        time = v
      },
      configurable: true,
    })
    video.play = vi.fn()
    host.appendChild(video)
    document.body.appendChild(host)
    return { host, video, getTime: () => time }
  }

  it('显示当前句听写卡：显示答案切换参考答案；切换句子后输入与答案重置', () => {
    const ctx = makeCtx({
      mode: 'dictation',
      player: { ...makeCtx().player, activeId: 1 },
    })
    const { container, rerenderCard } = renderCard(ctx)

    const input = container.querySelector('input[type="text"]')
    expect(input).toBeTruthy()
    expect(container.textContent).toContain('点击播放，听写句子')
    expect(container.textContent).not.toContain('hello world')

    fireEvent.change(input, { target: { value: 'hello word' } })
    expect(input.value).toBe('hello word')

    fireEvent.click(findButton(container, '显示答案'))
    expect(container.textContent).toContain('hello world')
    expect(container.textContent).toContain('参考答案')

    // 活跃句切换：输入清空、答案回到隐藏
    ctx.player.activeId = 2
    rerenderCard()
    const input2 = container.querySelector('input[type="text"]')
    expect(input2.value).toBe('')
    expect(container.textContent).not.toContain('hello world')
    expect(container.textContent).not.toContain('good morning')
  })

  it('播放句子按钮：seek 到当前句起点并播放视频', () => {
    const { host, video, getTime } = mountVideoHost()
    try {
      const ctx = makeCtx({
        mode: 'dictation',
        player: { ...makeCtx().player, activeId: 1 },
      })
      const { container } = renderCard(ctx)

      fireEvent.click(container.querySelector('button[aria-label="播放句子"]'))
      expect(getTime()).toBe(12.5)
      expect(video.play).toHaveBeenCalledTimes(1)
    } finally {
      host.remove()
    }
  })

  it('无字幕时显示加载占位', () => {
    const { container } = renderCard(makeCtx({ mode: 'dictation', subtitles: [] }))
    expect(container.textContent).toContain('字幕加载中…')
  })
})

describe('translate 模式', () => {
  it('默认只显示中文；点击"显示英文"揭示该句；活跃句自动揭示', () => {
    const ctx = makeCtx({ mode: 'translate' })
    const { container, rerenderCard } = renderCard(ctx)

    expect(container.textContent).toContain('你好世界')
    expect(container.textContent).not.toContain('hello world')
    expect(findButton(rowAt(container, 0), '显示英文')).toBeTruthy()

    fireEvent.click(findButton(rowAt(container, 0), '显示英文'))
    expect(rowAt(container, 0).textContent).toContain('hello world')
    // 其他行不受影响
    expect(rowAt(container, 1).textContent).not.toContain('good morning')

    // 活跃句自动揭示
    ctx.player.activeId = 2
    rerenderCard()
    expect(rowAt(container, 1).textContent).toContain('good morning')
  })

  it('行点击跳句；无字幕显示加载占位', () => {
    const ctx = makeCtx({ mode: 'translate' })
    const { container } = renderCard(ctx)
    fireEvent.click(rowAt(container, 2))
    expect(ctx.player.jumpToCue).toHaveBeenCalledWith(3)

    const empty = renderCard(makeCtx({ mode: 'translate', subtitles: [] }))
    expect(empty.container.textContent).toContain('字幕加载中…')
  })
})

describe('vocab 模式', () => {
  it('渲染词条与计数，点击词条取词，难度筛选择一留一', () => {
    const ctx = makeCtx({ mode: 'vocab' })
    const { container } = renderCard(ctx)

    expect(container.textContent).toContain('2 条')
    expect(container.textContent).toContain('apple')
    expect(container.textContent).toContain('苹果')
    expect(container.textContent).toContain('考研') // quantum 徽章

    fireEvent.click(rowAt(container, 0)) // 词条行本身是 button[data-index]
    expect(ctx.handleWordClick).toHaveBeenCalledWith('apple', expect.anything(), expect.anything())

    fireEvent.click(findButton(container, '考研'))
    expect(container.textContent).toContain('1 条')
    expect(container.textContent).toContain('quantum')
    expect(container.textContent).not.toContain('apple')
  })

  it('空态：无词条与筛选无匹配两种文案', () => {
    const empty = renderCard(makeCtx({ mode: 'vocab', extractedWords: [] }))
    expect(empty.container.textContent).toContain('暂无可识别词汇')

    const noMatch = renderCard(makeCtx({ mode: 'vocab', extractedWords: [WORDS[0]] }))
    fireEvent.click(findButton(noMatch.container, '考研'))
    expect(noMatch.container.textContent).toContain(`没有"考研"难度的词汇`)
  })
})

describe('横滑切句手势', () => {
  it('右滑超阈值 → prevCue，左滑超阈值 → nextCue，未超阈值不切句', () => {
    const ctx = makeCtx()
    const { container } = renderCard(ctx)
    const swipeArea = container.firstElementChild

    // 右滑 +150px（回退一句）
    fireTouch(swipeArea, 'touchstart', 200)
    fireTouch(swipeArea, 'touchmove', 350)
    fireTouch(swipeArea, 'touchend')
    expect(ctx.player.prevCue).toHaveBeenCalledTimes(1)
    expect(ctx.player.nextCue).not.toHaveBeenCalled()

    // 左滑 -150px（前进一句）
    fireTouch(swipeArea, 'touchstart', 200)
    fireTouch(swipeArea, 'touchmove', 50)
    fireTouch(swipeArea, 'touchend')
    expect(ctx.player.nextCue).toHaveBeenCalledTimes(1)
    expect(ctx.player.prevCue).toHaveBeenCalledTimes(1)

    // 轻扫 +30px 未过阈值：不切句
    fireTouch(swipeArea, 'touchstart', 200)
    fireTouch(swipeArea, 'touchmove', 230)
    fireTouch(swipeArea, 'touchend')
    expect(ctx.player.prevCue).toHaveBeenCalledTimes(1)
    expect(ctx.player.nextCue).toHaveBeenCalledTimes(1)
  })
})
