// @vitest-environment jsdom
// useCorpusStore：书签持久化——localStorage 引导（含损坏数据/非法字段兜底）、
// toggleBookmark 增删与即时落盘、多 hook 实例经 listeners 同步刷新。
// 模块级单例缓存（cache/bookmarksSet/listeners）→ 每用例 vi.resetModules 重载。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'

const KEY = 'lingoforge_corpus'

async function loadStore() {
  vi.resetModules()
  return import('./useCorpusStore.js')
}

function seed(raw) {
  localStorage.setItem(KEY, raw)
}

beforeEach(() => {
  localStorage.clear()
})

describe('useCorpusStore 加载', () => {
  it('无存储 → 空书签', async () => {
    const { useCorpusStore } = await loadStore()
    const { result } = renderHook(() => useCorpusStore())
    expect(result.current.bookmarks).toEqual([])
    expect(result.current.isBookmarked('ep1')).toBe(false)
  })

  it('已有书签 → 读出并命中；存储里的多余字段被裁掉', async () => {
    seed(JSON.stringify({ bookmarks: ['ep2', 'ep5'], legacyField: 1 }))
    const { useCorpusStore } = await loadStore()
    const { result } = renderHook(() => useCorpusStore())
    expect(result.current.bookmarks).toEqual(['ep2', 'ep5'])
    expect(result.current.isBookmarked('ep2')).toBe(true)
    expect(result.current.isBookmarked('ep1')).toBe(false)
  })

  it('损坏 JSON / bookmarks 非数组 → 兜底空列表', async () => {
    seed('{broken json')
    const m1 = await loadStore()
    const r1 = renderHook(() => m1.useCorpusStore())
    expect(r1.result.current.bookmarks).toEqual([])

    seed(JSON.stringify({ bookmarks: 'nope' }))
    const m2 = await loadStore()
    const r2 = renderHook(() => m2.useCorpusStore())
    expect(r2.result.current.bookmarks).toEqual([])
  })
})

describe('useCorpusStore toggleBookmark', () => {
  it('新增 → 追加到末尾并同步落盘', async () => {
    const { useCorpusStore } = await loadStore()
    const { result } = renderHook(() => useCorpusStore())
    act(() => result.current.toggleBookmark('ep1'))
    act(() => result.current.toggleBookmark('ep3'))
    expect(result.current.bookmarks).toEqual(['ep1', 'ep3'])
    expect(result.current.isBookmarked('ep3')).toBe(true)
    expect(JSON.parse(localStorage.getItem(KEY))).toEqual({ bookmarks: ['ep1', 'ep3'] })
  })

  it('再次 toggle → 移除并落盘', async () => {
    seed(JSON.stringify({ bookmarks: ['ep1', 'ep3'] }))
    const { useCorpusStore } = await loadStore()
    const { result } = renderHook(() => useCorpusStore())
    act(() => result.current.toggleBookmark('ep1'))
    expect(result.current.bookmarks).toEqual(['ep3'])
    expect(result.current.isBookmarked('ep1')).toBe(false)
    expect(JSON.parse(localStorage.getItem(KEY))).toEqual({ bookmarks: ['ep3'] })
  })

  it('两个 hook 实例共享同一 store：一处 toggle，另一处刷新可见', async () => {
    const { useCorpusStore } = await loadStore()
    const a = renderHook(() => useCorpusStore())
    const b = renderHook(() => useCorpusStore())
    act(() => a.result.current.toggleBookmark('ep9'))
    expect(b.result.current.isBookmarked('ep9')).toBe(true)
    expect(b.result.current.bookmarks).toEqual(['ep9'])
  })
})
