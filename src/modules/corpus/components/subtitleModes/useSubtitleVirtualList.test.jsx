// @vitest-environment jsdom
// useSubtitleVirtualList（桌面字幕模式共享虚拟化骨架）接线测试：
// - useVirtualizer 选项透传（count / estimateSize / overscan / getScrollElement）
// - id→index 映射经 useAutoScrollList 的 getVirtualIndex 暴露（默认 item.id，可自定义 getId）
// - setRowRef 合并「自动滚动 ref 注册 + 动态测量」：元素挂载即 measureElement，
//   activeId 变化时注册过的元素被 scrollIntoView 滚动（端到端走真实 useAutoScrollList）
// - scrollToVirtualIndex 委托给虚拟化器 scrollToIndex
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act, fireEvent } from '@testing-library/react'

vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: vi.fn(),
}))

// 包一层 spy 保留真实实现：既能断言传参，又能端到端验证 setRowRef → 自动滚动
vi.mock('../../hooks/useAutoScrollList.js', async (importOriginal) => {
  const actual = await importOriginal()
  return { useAutoScrollList: vi.fn(actual.useAutoScrollList) }
})

import { useVirtualizer } from '@tanstack/react-virtual'
import { useAutoScrollList } from '../../hooks/useAutoScrollList.js'
import { useSubtitleVirtualList } from './useSubtitleVirtualList.js'

const ITEMS = [
  { id: 's1', word: 'alpha' },
  { id: 's2', word: 'beta' },
  { id: 's3', word: 'gamma' },
]

let vzOptions
let fakeVz

function Probe({ items, activeId, getId }) {
  const { scrollParentRef, setRowRef, containerProps } = useSubtitleVirtualList({
    items,
    activeId,
    deps: [items],
    estimateSize: 42,
    overscan: 3,
    getId,
  })
  return (
    <div ref={scrollParentRef} {...containerProps} data-testid="scroll-parent">
      {items.map((it, i) => (
        <div key={i} data-index={i} ref={setRowRef(getId ? getId(it) : it.id)} />
      ))}
    </div>
  )
}

let scrollCalls

beforeEach(() => {
  vzOptions = null
  fakeVz = { scrollToIndex: vi.fn(), measureElement: vi.fn() }
  useVirtualizer.mockReset()
  useVirtualizer.mockImplementation((opts) => {
    vzOptions = opts
    return fakeVz
  })
  useAutoScrollList.mockClear()
  // jsdom 无 scrollIntoView：按元素记录调用（prototype 级 spy 会被所有元素共享，
  // 逐元素断言才分得清滚动的是哪一行）
  scrollCalls = []
  Element.prototype.scrollIntoView = function (arg) {
    scrollCalls.push({ el: this, arg })
  }
})

afterEach(() => {
  delete Element.prototype.scrollIntoView
})

const scrolledEls = () => scrollCalls.map((c) => c.el)

describe('useSubtitleVirtualList', () => {
  it('useVirtualizer 选项透传：count / estimateSize / overscan / getScrollElement', () => {
    const { container } = render(<Probe items={ITEMS} activeId={null} />)

    expect(useVirtualizer).toHaveBeenCalledTimes(1)
    expect(vzOptions.count).toBe(3)
    expect(vzOptions.estimateSize()).toBe(42)
    expect(vzOptions.overscan).toBe(3)
    expect(vzOptions.getScrollElement()).toBe(
      container.querySelector('[data-testid="scroll-parent"]')
    )
  })

  it('getVirtualIndex 默认按 item.id 映射，未知 id 返回 null', () => {
    render(<Probe items={ITEMS} activeId={null} />)
    const [, , opts] = useAutoScrollList.mock.calls[0]

    expect(opts.getVirtualIndex('s1')).toBe(0)
    expect(opts.getVirtualIndex('s3')).toBe(2)
    expect(opts.getVirtualIndex('nope')).toBeNull()
  })

  it('自定义 getId（词条列表按词形取行 id）', () => {
    render(<Probe items={ITEMS} activeId={null} getId={(it) => it.word} />)
    const [, , opts] = useAutoScrollList.mock.calls[0]

    expect(opts.getVirtualIndex('beta')).toBe(1)
    expect(opts.getVirtualIndex('s2')).toBeNull() // id 映射不再生效
  })

  it('setRowRef：行挂载即 measureElement 动态测量', () => {
    const { container } = render(<Probe items={ITEMS} activeId={null} />)
    const rows = [...container.querySelectorAll('[data-index]')]
    expect(fakeVz.measureElement).toHaveBeenCalledTimes(3)
    rows.forEach((el) => expect(fakeVz.measureElement).toHaveBeenCalledWith(el))
  })

  it('端到端：activeId 变化时已注册的行被 scrollIntoView 居中（真实 useAutoScrollList）', () => {
    const { container, rerender } = render(<Probe items={ITEMS} activeId={null} />)
    const row1 = container.querySelector('[data-index="1"]')
    expect(scrolledEls()).not.toContain(row1)

    rerender(<Probe items={ITEMS} activeId="s2" />)
    expect(scrollCalls).toHaveLength(1)
    expect(scrollCalls[0].el).toBe(row1)
    expect(scrollCalls[0].arg).toEqual({ block: 'center', behavior: 'smooth' })
  })

  it('scrollToVirtualIndex 委托给虚拟化器 scrollToIndex（虚拟化兜底滚动）', () => {
    render(<Probe items={ITEMS} activeId={null} />)
    const [, , opts] = useAutoScrollList.mock.calls[0]

    opts.scrollToVirtualIndex(2, { align: 'center', behavior: 'smooth' })
    expect(fakeVz.scrollToIndex).toHaveBeenCalledWith(2, { align: 'center', behavior: 'smooth' })
  })

  it('用户滚动抑制仍然生效：containerProps.onWheel 后 2s 内 activeId 变化不滚动', async () => {
    vi.useFakeTimers()
    try {
      const { container, rerender } = render(<Probe items={ITEMS} activeId="s1" />)
      const row1 = container.querySelector('[data-index="1"]')
      const row2 = container.querySelector('[data-index="2"]')
      expect(scrolledEls()).toEqual([container.querySelector('[data-index="0"]')]) // 挂载即滚到 s1

      act(() => fireEvent.wheel(container.querySelector('[data-testid="scroll-parent"]')))
      act(() => vi.advanceTimersByTime(500))
      rerender(<Probe items={ITEMS} activeId="s3" />)
      expect(scrolledEls()).not.toContain(row2) // 手动滚动 2s 窗口内抑制

      act(() => vi.advanceTimersByTime(1600))
      rerender(<Probe items={ITEMS} activeId="s2" />)
      expect(scrollCalls.at(-1).el).toBe(row1)
    } finally {
      vi.useRealTimers()
    }
  })
})
