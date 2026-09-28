// @vitest-environment jsdom
// useAutoScrollList：活跃项自动滚动——已注册元素 scrollIntoView 的对齐参数、
// 用户手动滚动 2s 内抑制、activeId 置空不滚、虚拟化兜底
// （先 scrollToVirtualIndex，等一帧 ref 注册后再 scrollIntoView 微调）。
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useAutoScrollList } from './useAutoScrollList.js'

let rafCallbacks

beforeEach(() => {
  vi.useFakeTimers()
  rafCallbacks = []
  vi.stubGlobal('requestAnimationFrame', (cb) => {
    rafCallbacks.push(cb)
    return rafCallbacks.length
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function makeEl() {
  const el = document.createElement('div')
  el.scrollIntoView = vi.fn()
  return el
}

function flushRaf() {
  act(() => {
    rafCallbacks.splice(0).forEach((cb) => cb())
  })
}

describe('useAutoScrollList', () => {
  it.each([
    ['center', {}],
    ['start', { scrollAlign: 'start' }],
  ])('activeId 变化且元素已注册 → scrollIntoView 以 %s 对齐', (align, opts) => {
    const el = makeEl()
    const { result, rerender } = renderHook(({ id }) => useAutoScrollList(id, [], opts), {
      initialProps: { id: null },
    })
    act(() => result.current.setItemRef('s1')(el))
    act(() => rerender({ id: 's1' }))
    expect(el.scrollIntoView).toHaveBeenCalledTimes(1)
    expect(el.scrollIntoView).toHaveBeenCalledWith({ block: align, behavior: 'smooth' })
  })

  it('activeId 切到 null 不滚动，切回已注册项恢复滚动', () => {
    const el = makeEl()
    const { result, rerender } = renderHook(({ id }) => useAutoScrollList(id), {
      initialProps: { id: 's1' },
    })
    act(() => result.current.setItemRef('s1')(el))
    act(() => rerender({ id: null }))
    expect(el.scrollIntoView).not.toHaveBeenCalled()
    act(() => rerender({ id: 's1' }))
    expect(el.scrollIntoView).toHaveBeenCalledTimes(1)
  })

  it('用户 2s 内滚动过 → 抑制自动滚动；超过 2s 窗口恢复', () => {
    const el1 = makeEl()
    const el2 = makeEl()
    const { result, rerender } = renderHook(({ id }) => useAutoScrollList(id), {
      initialProps: { id: null },
    })
    act(() => result.current.setItemRef('s1')(el1))
    act(() => result.current.setItemRef('s2')(el2))
    act(() => rerender({ id: 's1' }))
    expect(el1.scrollIntoView).toHaveBeenCalledTimes(1)

    // 模拟用户手动滚动（containerProps 挂到容器的 onWheel）
    act(() => result.current.containerProps.onWheel())
    act(() => vi.advanceTimersByTime(1000))
    act(() => rerender({ id: 's2' })) // 距手动滚动 1s < 2s → 抑制
    expect(el2.scrollIntoView).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(1100)) // 距手动滚动 2.1s
    act(() => rerender({ id: 's1' }))
    expect(el1.scrollIntoView).toHaveBeenCalledTimes(2)
  })

  it('元素未注册 → 先 scrollToVirtualIndex，一帧后 ref 注册再 scrollIntoView 微调', () => {
    const getVirtualIndex = vi.fn(() => 3)
    const scrollToVirtualIndex = vi.fn()
    const el = makeEl()
    const { result, rerender } = renderHook(
      ({ id }) => useAutoScrollList(id, [], { getVirtualIndex, scrollToVirtualIndex }),
      { initialProps: { id: null } }
    )

    act(() => rerender({ id: 'v1' }))
    expect(getVirtualIndex).toHaveBeenCalledWith('v1')
    expect(scrollToVirtualIndex).toHaveBeenCalledWith(3, {
      align: 'center',
      behavior: 'smooth',
    })
    expect(rafCallbacks).toHaveLength(1)
    expect(el.scrollIntoView).not.toHaveBeenCalled()

    // 虚拟化器渲染完成，ref 注册后帧回调再微调
    act(() => result.current.setItemRef('v1')(el))
    flushRaf()
    expect(el.scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' })
  })

  it('getVirtualIndex 返回 null → 不触发虚拟滚动也不排帧', () => {
    const getVirtualIndex = vi.fn(() => null)
    const scrollToVirtualIndex = vi.fn()
    const { rerender } = renderHook(
      ({ id }) => useAutoScrollList(id, [], { getVirtualIndex, scrollToVirtualIndex }),
      { initialProps: { id: null } }
    )

    act(() => rerender({ id: 'ghost' }))
    expect(scrollToVirtualIndex).not.toHaveBeenCalled()
    expect(rafCallbacks).toHaveLength(0)
  })
})
