// @vitest-environment jsdom
// favoriteDicts 测试：增删查/持久化/订阅通知、服务端下拉覆盖、
// 坏 localStorage bootstrap、落盘与同步失败（配额满/隐私模式/断网）不崩溃。
import { describe, it, expect, beforeEach, vi } from 'vitest'

const { toggleFavoriteDict } = vi.hoisted(() => ({ toggleFavoriteDict: vi.fn() }))
const { fetchFavoriteDicts } = vi.hoisted(() => ({ fetchFavoriteDicts: vi.fn() }))
vi.mock('../lib/api-favorites', () => ({
  fetchFavoriteDicts,
  toggleFavoriteDict,
}))

const KEY = 'lf_favorite_dicts'

beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
  toggleFavoriteDict.mockReset().mockResolvedValue({ success: true })
  fetchFavoriteDicts.mockReset().mockResolvedValue({ dicts: [] })
})

describe('favoriteDicts', () => {
  it('toggle 切换收藏并落盘', async () => {
    const mod = await import('./favoriteDicts.js')
    expect(mod.isFavorite('cet4')).toBe(false)
    mod.toggleFavorite('cet4')
    expect(mod.isFavorite('cet4')).toBe(true)
    expect(JSON.parse(localStorage.getItem(KEY))).toEqual(['cet4'])

    mod.toggleFavorite('cet4')
    expect(mod.isFavorite('cet4')).toBe(false)
    expect(toggleFavoriteDict).toHaveBeenCalledTimes(2)
  })

  it('多词增删查：互不影响，落盘内容与内存态一致', async () => {
    const mod = await import('./favoriteDicts.js')
    mod.toggleFavorite('cet4')
    mod.toggleFavorite('gaokao')
    mod.toggleFavorite('ielts')

    expect(mod.getFavorites()).toEqual(['cet4', 'gaokao', 'ielts'])
    expect(mod.isFavorite('gaokao')).toBe(true)
    expect(mod.isFavorite('sat')).toBe(false)

    mod.toggleFavorite('gaokao') // 中间项移除不影响其余顺序
    expect(mod.getFavorites()).toEqual(['cet4', 'ielts'])
    expect(JSON.parse(localStorage.getItem(KEY))).toEqual(['cet4', 'ielts'])

    mod.toggleFavorite('gaokao') // 重新收藏追加到尾部
    expect(mod.getFavorites()).toEqual(['cet4', 'ielts', 'gaokao'])
  })

  it('坏 localStorage（非法 JSON / 非数组）bootstrap 回退空表，不抛错', async () => {
    localStorage.setItem(KEY, '{not json')
    const mod = await import('./favoriteDicts.js')
    expect(mod.getFavorites()).toEqual([])

    localStorage.setItem(KEY, '"just a string"') // 合法 JSON 但非数组
    vi.resetModules()
    const mod2 = await import('./favoriteDicts.js') // 重新加载走 bootstrap
    expect(mod2.getFavorites()).toEqual([])
    expect(mod2.isFavorite('just a string')).toBe(false)
  })

  it('重启会话（重新加载模块）从 localStorage 恢复收藏', async () => {
    const mod = await import('./favoriteDicts.js')
    mod.toggleFavorite('cet4')
    mod.toggleFavorite('ielts')

    const mod2 = await import('./favoriteDicts.js')
    expect(mod2.isFavorite('cet4')).toBe(true)
    expect(mod2.isFavorite('ielts')).toBe(true)
    expect(mod2.isFavorite('sat')).toBe(false)
  })

  it('subscribe：toggle 与服务端同步都广播监听器，退订后不再收', async () => {
    const mod = await import('./favoriteDicts.js')
    const calls = []
    const unsub = mod.subscribe(() => calls.push(1))

    mod.toggleFavorite('cet4')
    expect(calls).toHaveLength(1)

    fetchFavoriteDicts.mockResolvedValueOnce({ dicts: ['toefl'] })
    await mod.syncFavoriteDictsFromServer()
    expect(calls).toHaveLength(2)
    expect(mod.isFavorite('toefl')).toBe(true)

    unsub()
    mod.toggleFavorite('cet4')
    expect(calls).toHaveLength(2)
  })
})

describe('favoriteDicts · 失败路径', () => {
  it('localStorage 写入抛异常时不崩溃，内存态保持一致（回归：persist 无容错）', async () => {
    const mod = await import('./favoriteDicts.js')
    const orig = localStorage.setItem.bind(localStorage)
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    localStorage.setItem = vi.fn(() => {
      throw new Error('QuotaExceededError')
    })

    try {
      expect(() => mod.toggleFavorite('cet4')).not.toThrow()
      expect(mod.isFavorite('cet4')).toBe(true) // 内存态仍正确
    } finally {
      localStorage.setItem = orig
      warnSpy.mockRestore()
    }
  })

  it('服务端 toggle 同步失败不影响本地收藏状态（fire-and-forget）', async () => {
    const mod = await import('./favoriteDicts.js')
    toggleFavoriteDict.mockRejectedValue(new Error('network down'))
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    try {
      expect(() => mod.toggleFavorite('cet4')).not.toThrow()
      expect(mod.isFavorite('cet4')).toBe(true)
      await new Promise((r) => setTimeout(r, 0)) // 等 rejected promise 的 catch 走完
    } finally {
      warnSpy.mockRestore()
    }
  })

  it('服务端下拉失败静默：本地收藏保持不变', async () => {
    const mod = await import('./favoriteDicts.js')
    mod.toggleFavorite('cet4')

    fetchFavoriteDicts.mockRejectedValueOnce(new Error('sync down'))
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      await expect(mod.syncFavoriteDictsFromServer()).resolves.toBeUndefined()
      expect(mod.isFavorite('cet4')).toBe(true)
      expect(JSON.parse(localStorage.getItem(KEY))).toEqual(['cet4'])
    } finally {
      warnSpy.mockRestore()
    }
  })
})

describe('favoriteDicts · syncFavoriteDictsFromServer 覆盖语义', () => {
  it('服务端数据整体覆盖本地（含删除本地已有项），并落盘', async () => {
    const mod = await import('./favoriteDicts.js')
    mod.toggleFavorite('cet4')
    mod.toggleFavorite('gaokao')

    fetchFavoriteDicts.mockResolvedValueOnce({ dicts: ['toefl', 'ielts'] })
    await mod.syncFavoriteDictsFromServer()

    expect(mod.getFavorites()).toEqual(['toefl', 'ielts'])
    expect(mod.isFavorite('cet4')).toBe(false) // 本地项被服务端权威数据覆盖
    expect(JSON.parse(localStorage.getItem(KEY))).toEqual(['toefl', 'ielts'])
  })

  it('服务端返回缺失 dicts 字段时回退空表', async () => {
    const mod = await import('./favoriteDicts.js')
    mod.toggleFavorite('cet4')

    fetchFavoriteDicts.mockResolvedValueOnce({})
    await mod.syncFavoriteDictsFromServer()
    expect(mod.getFavorites()).toEqual([])
  })
})
