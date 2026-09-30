// @vitest-environment jsdom
// useErrorTracking 错键明细合批回归：连续错键不再逐键开 IDB 事务，
// 缓冲 2s 后单次 idbBulkPut；getRecentErrors 在落盘前也能读到缓冲行。
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  idbBulkPut: vi.fn().mockResolvedValue(),
  idbGetAll: vi.fn().mockResolvedValue([]),
  idbDelete: vi.fn().mockResolvedValue(),
}))
vi.mock('../utils/idb', () => mocks)

import useErrorTracking from './useErrorTracking.js'

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  mocks.idbGetAll.mockResolvedValue([])
})

afterEach(() => {
  // 冲掉模块级缓冲，避免上一用例的待写行泄漏到下一用例
  act(() => {
    vi.advanceTimersByTime(2100)
  })
  vi.useRealTimers()
})

function wrongKey(hook, word, expected, typed, letterIndex) {
  act(() => {
    hook.current.onError({ name: word }, expected, typed, letterIndex)
  })
}

describe('错键明细合批落盘', () => {
  it('连续 3 个错键只触发一次批量写入，且落盘前不写 IDB', async () => {
    const { result } = renderHook(() => useErrorTracking())
    wrongKey(result, 'apple', 'a', 's', 0)
    wrongKey(result, 'apple', 'p', 'o', 1)
    wrongKey(result, 'banana', 'b', 'v', 0)

    // 缓冲期内零 IDB 事务（回归点：旧实现逐键 idbPut）
    expect(mocks.idbBulkPut).not.toHaveBeenCalled()

    await act(async () => {
      vi.advanceTimersByTime(2100)
    })
    expect(mocks.idbBulkPut).toHaveBeenCalledTimes(1)
    const [store, batch] = mocks.idbBulkPut.mock.calls[0]
    expect(store).toBe('errorDetails')
    expect(batch).toHaveLength(3)
    expect(batch[0]).toMatchObject({ word: 'apple', expected: 'a', typed: 's' })
  })

  it('getRecentErrors 在批量落盘前也能读到缓冲中的错键', async () => {
    const { result } = renderHook(() => useErrorTracking())
    wrongKey(result, 'apple', 'a', 's', 0)
    const recent = await result.current.getRecentErrors(30)
    expect(recent).toHaveLength(1)
    expect(recent[0].word).toBe('apple')
    expect(mocks.idbBulkPut).not.toHaveBeenCalled()
  })

  it('expected/typed 非字符串直接跳过，不入缓冲', async () => {
    const { result } = renderHook(() => useErrorTracking())
    act(() => {
      result.current.onError({ name: 'apple' }, undefined, 'a', 0)
    })
    const recent = await result.current.getRecentErrors(30)
    expect(recent).toHaveLength(0)
    await act(async () => {
      vi.advanceTimersByTime(2100)
    })
    expect(mocks.idbBulkPut).not.toHaveBeenCalled()
  })
})

describe('错键模式分类（classifyError）', () => {
  // 分类仅看 word/letterIndex/expected/typed 四元组，与落盘无关：
  // 借缓冲行的 pattern 字段断言各分支（优先级：双写遗漏 > 元音混淆 > 相邻键位 > other）
  async function patternOf(word, letterIndex, expected, typed) {
    const { result } = renderHook(() => useErrorTracking())
    wrongKey(result, word, expected, typed, letterIndex)
    const recent = await result.current.getRecentErrors(30)
    // pendingDetails 是模块级缓冲，同用例内多次 patternOf 会累积：
    // 取最后一行才是本次错键的分类
    return recent[recent.length - 1]?.pattern
  }

  it('双写遗漏：期望字母与前一位相同（apple 第 3 位 p）', async () => {
    expect(await patternOf('apple', 2, 'p', 'l')).toBe('doubleLetter')
    // 第 2 位 p 的前一位是 a：不构成双写，p 的邻接键不含 l → other
    expect(await patternOf('apple', 1, 'p', 'l')).toBe('other')
  })

  it('元音混淆：期望与误打都是元音；仅一方为元音不命中', async () => {
    expect(await patternOf('cat', 1, 'a', 'e')).toBe('vowel')
    // 期望 a（元音）、误打 k（辅音）：走后续分支，a 的邻接键 s/q 不含 k → other
    expect(await patternOf('cat', 1, 'a', 'k')).toBe('other')
  })

  it('相邻键位：QWERTY 邻接表命中', async () => {
    expect(await patternOf('dog', 0, 'd', 's')).toBe('adjacentKey') // d 的邻接 s/f/e
    expect(await patternOf('cat', 0, 'c', 'x')).toBe('adjacentKey') // c 的邻接 x/v
  })

  it('其余归入 other（非邻接、非元音对）', async () => {
    expect(await patternOf('dog', 0, 'd', 'p')).toBe('other')
  })
})
