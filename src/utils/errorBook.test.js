// @vitest-environment jsdom
// 错题本服务端同步的合批 / 失败重试 / 删除跳过逻辑测试。
//
// 回归背景：flush 失败后增量虽被还回队列，但没有人重新武装定时器，
// 增量会一直滞留到用户下次打错同一词或页面隐藏，服务端 wrong_count 永久滞后。
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

const { addWordToBook, removeWordFromBook, clearWordBook, fetchWordBook } = vi.hoisted(() => ({
  addWordToBook: vi.fn(),
  removeWordFromBook: vi.fn(),
  clearWordBook: vi.fn(),
  fetchWordBook: vi.fn(),
}))

vi.mock('../lib/api-wordbooks', () => ({
  addWordToBook,
  removeWordFromBook,
  clearWordBook,
  fetchWordBook,
}))
vi.mock('./idb.js', () => ({
  idbPut: vi.fn().mockResolvedValue(),
  idbDelete: vi.fn().mockResolvedValue(),
  idbClear: vi.fn().mockResolvedValue(),
  idbBulkPut: vi.fn().mockResolvedValue(),
}))

// errorBook 是模块级单例（_cache / pendingSyncDeltas / syncTimer），
// 逐用例重载模块拿干净状态；注意旧实例挂在 document/window 上的兜底监听不会消失，
// 因此每个用例结束时必须让 pending 增量清零，避免旧监听在后续用例里补发请求。
let warnSpy
beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  vi.resetModules()
  addWordToBook.mockReset()
  removeWordFromBook.mockReset().mockResolvedValue({ success: true })
  clearWordBook.mockReset().mockResolvedValue({ success: true })
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  warnSpy.mockRestore()
  vi.clearAllTimers()
  vi.useRealTimers()
})

const WORD = { word: 'apple', trans: ['[n] 苹果'], notation: 'ˈæpl', dictName: 'CET4' }
const KEY = 'typingword_wrong'

describe('errorBook 服务端同步', () => {
  it('同步失败后定时重试，成功后停止（回归：修复前失败后不再有任何重试）', async () => {
    const { addToErrorBook } = await import('./errorBook')
    addWordToBook
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValue({ success: true })

    addToErrorBook(WORD)
    await vi.advanceTimersByTimeAsync(2000) // 首次 flush → 失败
    expect(addWordToBook).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(10 * 1000) // 重试间隔（SYNC_RETRY_MS）→ 第二次成功
    expect(addWordToBook).toHaveBeenCalledTimes(2)
    expect(addWordToBook.mock.calls[1][1]).toMatchObject({ name: 'apple', delta: 1 })

    await vi.advanceTimersByTimeAsync(60 * 1000) // 成功后不再重试
    expect(addWordToBook).toHaveBeenCalledTimes(2)
  })

  it('连续失败达到重试上限后停发；再次打错该词会重新触发同步', async () => {
    const { addToErrorBook } = await import('./errorBook')
    addWordToBook.mockRejectedValue(new Error('server down'))

    addToErrorBook(WORD)
    await vi.advanceTimersByTimeAsync(2000) // 第 1 次（首刷）
    await vi.advanceTimersByTimeAsync(10 * 1000) // 重试 1
    await vi.advanceTimersByTimeAsync(10 * 1000) // 重试 2
    await vi.advanceTimersByTimeAsync(10 * 1000) // 重试 3（达到 SYNC_RETRY_MAX）
    expect(addWordToBook).toHaveBeenCalledTimes(4)

    await vi.advanceTimersByTimeAsync(60 * 1000) // 超上限，停发
    expect(addWordToBook).toHaveBeenCalledTimes(4)

    // 收尾：让同步成功，清空 pending，避免本用例的模块实例残留增量
    addWordToBook.mockResolvedValue({ success: true })
    addToErrorBook({ ...WORD, trans: ['[n] 苹果'] })
    await vi.advanceTimersByTimeAsync(2000)
    expect(addWordToBook).toHaveBeenCalledTimes(5)
  })

  it('同一词 2s 内多次打错只发一次请求，delta 为累计增量', async () => {
    const { addToErrorBook } = await import('./errorBook')
    addWordToBook.mockResolvedValue({ success: true })

    addToErrorBook(WORD)
    addToErrorBook(WORD)
    addToErrorBook(WORD)
    await vi.advanceTimersByTimeAsync(2000)

    expect(addWordToBook).toHaveBeenCalledTimes(1)
    expect(addWordToBook.mock.calls[0][1]).toMatchObject({ name: 'apple', delta: 3 })
  })

  it('flush 前词已被删除则跳过服务端写入，避免把删掉的词同步回去', async () => {
    const { addToErrorBook, removeFromErrorBook } = await import('./errorBook')
    addWordToBook.mockResolvedValue({ success: true })

    addToErrorBook(WORD)
    removeFromErrorBook('apple')
    await vi.advanceTimersByTimeAsync(5000)

    expect(addWordToBook).not.toHaveBeenCalled()
  })

  it('页面隐藏兜底 flush 走 keepalive 请求（卸载阶段普通 fetch 会被终止）', async () => {
    const { addToErrorBook } = await import('./errorBook')
    addWordToBook.mockResolvedValue({ success: true })

    addToErrorBook(WORD)
    // 不等 2s debounce，直接触发页面隐藏兜底
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))

    expect(addWordToBook).toHaveBeenCalledTimes(1)
    expect(addWordToBook.mock.calls[0][2]).toEqual({ keepalive: true })
  })

  it('add 在途时本地删词：remove 排队等待 add 完成后再发，服务端最终无此词（A5 回归）', async () => {
    let resolveAdd
    addWordToBook.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveAdd = resolve
      })
    )
    const { addToErrorBook, removeFromErrorBook } = await import('./errorBook')

    addToErrorBook(WORD)
    await vi.advanceTimersByTimeAsync(2000) // flush → add 请求在途
    expect(addWordToBook).toHaveBeenCalledTimes(1)

    removeFromErrorBook('apple') // remove 入队，等待在途 add 完成后再发
    expect(removeWordFromBook).not.toHaveBeenCalled()

    resolveAdd({ success: true })
    await vi.advanceTimersByTimeAsync(0)
    expect(removeWordFromBook).toHaveBeenCalledTimes(1)
    expect(removeWordFromBook).toHaveBeenCalledWith('error', 'apple')

    // 收尾：removeFromErrorBook 现走 2s debounce 落盘，冲掉本实例的 pending persist，
    // 否则旧实例带着 persistDirty=true 退场，后续用例派发 pagehide 时会把
    // 本用例的空错题本 {"words":[]} 写进 storage（文件头注释的「pending 清零」约定）
    await vi.advanceTimersByTimeAsync(2000)
  })
})

describe('removeFromErrorBook 落盘 debounce（错题本打字模式自动消除逐词同步全量 stringify 会随库增大卡顿）', () => {
  it('remove 挂 2s debounce：窗口内不写盘，到点写入且不含该词', async () => {
    const { addToErrorBook, removeFromErrorBook } = await import('./errorBook')
    addToErrorBook(WORD)
    await vi.advanceTimersByTimeAsync(2000) // add 先落盘

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem')
    removeFromErrorBook('apple')
    expect(setItemSpy).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(2000)
    const writes = setItemSpy.mock.calls.filter((c) => c[0] === KEY)
    expect(writes).toHaveLength(1)
    expect(JSON.parse(writes[0][1]).words).toHaveLength(0)
    setItemSpy.mockRestore()
  })

  it('debounce 窗口内 pagehide 兜底立即落盘', async () => {
    const { addToErrorBook, removeFromErrorBook } = await import('./errorBook')
    addToErrorBook(WORD)
    await vi.advanceTimersByTimeAsync(2000)

    removeFromErrorBook('apple')
    window.dispatchEvent(new Event('pagehide'))

    expect(JSON.parse(localStorage.getItem(KEY)).words).toHaveLength(0)
  })
})

describe('resetErrorBookCache（登出断开内存态）', () => {
  it('登出后清空待上云增量队列：到达原 debounce 时刻也不把旧账号数据发出去', async () => {
    const { addToErrorBook, resetErrorBookCache } = await import('./errorBook')
    addWordToBook.mockResolvedValue({ success: true })

    addToErrorBook(WORD)
    resetErrorBookCache()

    await vi.advanceTimersByTimeAsync(2000) // 原 flush 时刻
    await vi.advanceTimersByTimeAsync(60 * 1000)
    expect(addWordToBook).not.toHaveBeenCalled()
  })

  it('登出后在途请求的迟到失败不再把增量还回队列重试（epoch 守卫）', async () => {
    const { addToErrorBook, resetErrorBookCache } = await import('./errorBook')
    addWordToBook.mockRejectedValueOnce(new Error('network down'))

    addToErrorBook(WORD)
    await vi.advanceTimersByTimeAsync(2000) // 首刷失败 → 增量还回队列并武装重试
    expect(addWordToBook).toHaveBeenCalledTimes(1)

    resetErrorBookCache() // 登出：清空队列并递增 epoch
    await vi.advanceTimersByTimeAsync(60 * 1000) // 旧会话的重试被丢弃
    expect(addWordToBook).toHaveBeenCalledTimes(1)
  })
})

describe('落盘守卫（回归：登出断开后 pagehide 把 {"words":null} 写进 storage，下次启动错题本被清空）', () => {
  it('reset 后触发 pagehide 不再落盘，存量错题保留', async () => {
    const { addToErrorBook, resetErrorBookCache } = await import('./errorBook')
    addToErrorBook({ ...WORD, word: 'guardreset' })
    await vi.advanceTimersByTimeAsync(2000) // 完成一次正常落盘
    expect(JSON.parse(localStorage.getItem(KEY)).words).toHaveLength(1)

    resetErrorBookCache() // 登出断开内存态
    window.dispatchEvent(new Event('pagehide')) // 修复前这里写 {"words":null}

    const saved = JSON.parse(localStorage.getItem(KEY))
    expect(saved.words).toHaveLength(1)
    expect(saved.words[0]).toMatchObject({ name: 'guardreset' })
  })

  it('落盘完成后无新变更，pagehide 兜底跳过重复全量写', async () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem')
    const { addToErrorBook } = await import('./errorBook')
    addToErrorBook({ ...WORD, word: 'guardnoop' })
    await vi.advanceTimersByTimeAsync(2000)
    setItemSpy.mockClear()

    window.dispatchEvent(new Event('pagehide'))

    // 只看本用例词的写：更早用例的模块实例监听仍在，与本用例无关
    const writes = setItemSpy.mock.calls.filter(
      (c) => c[0] === KEY && String(c[1]).includes('guardnoop')
    )
    expect(writes).toHaveLength(0)
    setItemSpy.mockRestore()
  })
})

describe('syncErrorBookFromServer · 登出竞态守卫', () => {
  it('登出发生在下拉在途时：迟到的响应不写回内存态/不落盘（跨账号污染防线）', async () => {
    let resolveFetch
    fetchWordBook.mockReturnValueOnce(
      new Promise((r) => {
        resolveFetch = r
      })
    )
    const { syncErrorBookFromServer, resetErrorBookCache, getErrorBook } =
      await import('./errorBook')

    const p = syncErrorBookFromServer()
    resetErrorBookCache() // 登出：断开内存态
    resolveFetch({ words: [{ name: 'old-account' }] })
    await p

    // 修复前：迟到的响应把旧账号数据写回 _cache 并 persistNow 落盘
    expect(getErrorBook().words).toEqual([])
    expect(localStorage.getItem(KEY)).toBeNull()
  })
})

describe('clearErrorBook · 与在途 add 的串行化', () => {
  it('清空等待在途 add 落定后再发，被清的词不在服务端复活', async () => {
    let resolveAdd
    addWordToBook.mockReturnValueOnce(
      new Promise((r) => {
        resolveAdd = r
      })
    )
    const { addToErrorBook, clearErrorBook } = await import('./errorBook')

    addToErrorBook(WORD)
    await vi.advanceTimersByTimeAsync(2000) // flush → add 请求在途
    clearErrorBook()
    expect(clearWordBook).not.toHaveBeenCalled() // 先等 add

    resolveAdd({ success: true })
    await vi.advanceTimersByTimeAsync(0)
    expect(clearWordBook).toHaveBeenCalledTimes(1) // add 落定后 clear 才发出
  })
})

describe('name 索引与缓存生命周期（Map 索引回归）', () => {
  it('删除后重加是新条目 wrongCount=1；清空后重加不复活旧计数', async () => {
    const { addToErrorBook, removeFromErrorBook, clearErrorBook, getErrorBook } =
      await import('./errorBook.js')
    addToErrorBook(WORD)
    addToErrorBook(WORD)
    expect(getErrorBook().words[0].wrongCount).toBe(2)

    removeFromErrorBook('apple')
    expect(getErrorBook().words).toHaveLength(0)
    addToErrorBook(WORD)
    // 索引残留旧条目的话，这里会错误地递增幽灵条目得到 3
    const reAdded = getErrorBook().words
    expect(reAdded).toHaveLength(1)
    expect(reAdded[0].wrongCount).toBe(1)

    addToErrorBook(WORD)
    expect(getErrorBook().words[0].wrongCount).toBe(2)
    clearErrorBook()
    expect(getErrorBook().words).toHaveLength(0)
    addToErrorBook(WORD)
    // clear 后索引未清的话，重加会命中已清条目
    const afterClear = getErrorBook().words
    expect(afterClear).toHaveLength(1)
    expect(afterClear[0].wrongCount).toBe(1)
  })

  it('服务端下拉覆盖后索引指向新条目：重加递增的是新对象', async () => {
    vi.useFakeTimers()
    try {
      const { addToErrorBook, syncErrorBookFromServer, getErrorBook } =
        await import('./errorBook.js')
      fetchWordBook.mockResolvedValue({
        words: [{ name: 'apple', trans: ['[n] 服务器释义'], wrongCount: 7 }],
      })
      await syncErrorBookFromServer()
      addToErrorBook(WORD)
      const words = getErrorBook().words
      expect(words).toHaveLength(1)
      expect(words[0].wrongCount).toBe(8) // 7 + 1，走索引递增而非新 unshift
      expect(words[0].trans).toEqual(['[n] 苹果'])
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('syncErrorBookFromServer · 覆盖窗口不丢在途增量（回归）', () => {
  // 场景：会话恢复/登录后 syncWordBooksFromServer 与打字页渲染并行（不 await），
  // fetch 在途时用户已打错新词，增量挂在 2s debounce 尚未上云。
  // 修复前：fetch 返回 → pendingSyncDeltas.clear() + _cache 覆盖 →
  // 新词本地与服务器双丢、永久丢失。
  it('sync 在途打错的新词不被服务端快照覆盖丢弃，且增量随后上云', async () => {
    let resolveFetch
    fetchWordBook.mockReturnValueOnce(
      new Promise((r) => {
        resolveFetch = r
      })
    )
    addWordToBook.mockResolvedValue({ success: true })
    const { syncErrorBookFromServer, addToErrorBook, getErrorBook } = await import('./errorBook.js')

    const p = syncErrorBookFromServer() // fetch 在途
    addToErrorBook(WORD) // 用户已恢复打字，立刻打错 apple（服务端从未有过该词）
    resolveFetch({ words: [{ name: 'server-word', trans: ['[n] 服务端词'], wrongCount: 3 }] })
    await p

    // 修复前：apple 消失，只剩 server-word
    const names = getErrorBook().words.map((w) => w.name)
    expect(names).toContain('apple')
    expect(names).toContain('server-word')
    // 覆盖落盘后 localStorage 同样保留两词
    expect(JSON.parse(localStorage.getItem(KEY)).words.map((w) => w.name)).toEqual(
      expect.arrayContaining(['apple', 'server-word'])
    )

    // 保留下来的增量沿用 2s debounce 链路上云，服务端最终收敛
    await vi.advanceTimersByTimeAsync(2000)
    expect(addWordToBook).toHaveBeenCalledWith(
      'error',
      expect.objectContaining({ name: 'apple', delta: 1 }),
      expect.anything()
    )
  })

  it('词已在服务端快照中时：本地显示为快照计数 + 未上云增量，增量保留待发', async () => {
    let resolveFetch
    fetchWordBook.mockReturnValueOnce(
      new Promise((r) => {
        resolveFetch = r
      })
    )
    addWordToBook.mockResolvedValue({ success: true })
    const { syncErrorBookFromServer, addToErrorBook, getErrorBook } = await import('./errorBook.js')

    const p = syncErrorBookFromServer()
    addToErrorBook(WORD) // 打错 apple 两次，增量 2 未上云
    addToErrorBook(WORD)
    resolveFetch({ words: [{ name: 'apple', trans: ['[n] 服务器释义'], wrongCount: 5 }] })
    await p

    // 服务端快照 wrongCount=5 + 待上云增量 2：本地显示与增量上云后的服务端终值一致
    expect(getErrorBook().words).toHaveLength(1)
    expect(getErrorBook().words[0].wrongCount).toBe(7)

    await vi.advanceTimersByTimeAsync(2000)
    expect(addWordToBook).toHaveBeenCalledWith(
      'error',
      expect.objectContaining({ name: 'apple', delta: 2 }),
      expect.anything()
    )
  })

  it('sync 失败（fetch 抛错）时不动本地缓存与待上云增量', async () => {
    fetchWordBook.mockRejectedValueOnce(new Error('sync down'))
    const { syncErrorBookFromServer, addToErrorBook, getErrorBook } = await import('./errorBook.js')
    addWordToBook.mockResolvedValue({ success: true })

    addToErrorBook(WORD)
    await syncErrorBookFromServer()
    expect(getErrorBook().words.map((w) => w.name)).toEqual(['apple'])

    await vi.advanceTimersByTimeAsync(2000)
    expect(addWordToBook).toHaveBeenCalledWith(
      'error',
      expect.objectContaining({ name: 'apple', delta: 1 }),
      expect.anything()
    )
  })
})

describe('addToErrorBook · trans 空值守卫（回归）', () => {
  // 修复前：existing 分支无条件写 existing.trans = []（trans 为 undefined 时），
  // 无释义调用方一次误触发就清空存量释义
  it('existing 分支 trans 为 undefined 时保留存量释义', async () => {
    const { addToErrorBook, getErrorBook } = await import('./errorBook.js')
    addWordToBook.mockResolvedValue({ success: true })

    addToErrorBook(WORD)
    addToErrorBook({ word: 'apple' }) // 不带释义的调用：只累计数，不动释义

    const entry = getErrorBook().words.find((w) => w.name === 'apple')
    expect(entry.wrongCount).toBe(2)
    expect(entry.trans).toEqual(['[n] 苹果'])
  })

  it('existing 分支带新释义（数组或字符串）时正常覆盖', async () => {
    const { addToErrorBook, getErrorBook } = await import('./errorBook.js')
    addWordToBook.mockResolvedValue({ success: true })

    addToErrorBook(WORD)
    addToErrorBook({ ...WORD, trans: '[n] 苹果树; 苹果' })

    const entry = getErrorBook().words.find((w) => w.name === 'apple')
    expect(entry.trans).toEqual(['[n] 苹果树', '苹果'])
  })
})
