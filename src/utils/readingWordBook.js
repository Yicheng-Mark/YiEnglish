import {
  addWordToBook,
  removeWordFromBook,
  fetchWordBook,
  replaceWordBook,
} from '../lib/api-wordbooks'
import { idbDelete, idbClear, idbBulkPut } from './idb.js'
import { findWordInMap } from './wordLookup.js'
import { buildDictWordMap } from './dictWordMap.js'

const STORAGE_KEY = 'lingoforge_reading_words'

// 内存缓存为唯一数据源：所有变更先改内存，2s debounce 落盘（localStorage 全量 +
// IDB 增量合批）——照 errorBook.js 的既有模式。词本打字模式的「答对自动移除」
// 每词触发一次写，若每次全量 stringify + setItem + 逐词 DELETE，词本积累后
// 会有每词一顿的抖动。
let _cache = null

// 本会话是否已完成一次服务端下拉（sync 成功置 true，登出 reset 置 false）。
// enrich 的 replaceWordBook 是「整本替换」：仅当缓存确认来自当前账号的服务端权威
// 数据时才允许上推——登录同步失败/在途时本地 bootstrap 的是这台浏览器上一个账号
// 残留的 localStorage 数据，此时上推会把别人的词本整本写进当前账号
let syncedFromServer = false

// 迁移标志单向置位：正缓存——读到 true 后不再碰 localStorage（打字热路径免读）
let migratedCache = false
function isMigrated() {
  if (migratedCache) return true
  migratedCache = localStorage.getItem(STORAGE_KEY + '_migrated') === '1'
  return migratedCache
}

function ensureCache() {
  if (_cache !== null) return
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    _cache = saved ? JSON.parse(saved).words || [] : []
  } catch {
    _cache = []
  }
}

// --- 落盘 debounce ---
const PERSIST_DEBOUNCE_MS = 2000
let persistTimer = null
// 有未落盘变更才写：pagehide/visibilitychange 兜底在无变更时跳过，避免每次切标签页白做一次全量 stringify
let persistDirty = false

// IDB 写入合批：2s 窗口内同词多次变更只落最终一条，逐词 idbPut 会排队
// IDB 事务，密集写入时抖动输入延迟
const pendingIdbPuts = new Map()

function flushIdbPuts() {
  if (pendingIdbPuts.size === 0) return
  const values = Array.from(pendingIdbPuts.values())
  pendingIdbPuts.clear()
  idbBulkPut('readingWords', values).catch((e) =>
    console.warn('[IDB] readingWords bulk put failed:', e)
  )
}

function writeStorageNow() {
  // _cache === null（登出断开/本会话从未触碰）时不得落盘：
  // 写 {"words":null} 会覆盖存量词本，ensureCache 读回即被清空
  if (_cache === null) return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ words: _cache }))
    persistDirty = false
  } catch (e) {
    console.error('Failed to persist reading word book:', e)
  }
  flushIdbPuts()
}

function schedulePersist() {
  persistDirty = true
  if (persistTimer) return
  persistTimer = setTimeout(() => {
    persistTimer = null
    writeStorageNow()
  }, PERSIST_DEBOUNCE_MS)
}

function persistNow() {
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  writeStorageNow()
}

// --- 服务端写按词串行（移植 errorBook.js 的 enqueueServerMutation 模式）---
// 同一词条的服务端写必须保持用户操作顺序：add 在途时本地删词，若 add 晚于
// delete 到达服务端，词条会「复活」。队列空时直接调用，保持首次请求仍在当前调用栈启动。
const serverMutationQueue = new Map()
// 会话代号：登出重置后自增，丢弃旧会话仍在排队的 mutation——
// 慢网络下 in-flight add 的链式 delete 可能在新账号登录后才发出，
// 不加守卫会用新账号的 cookie 删新账号的同名词
let serverMutationEpoch = 0

// 服务端写失败重试参数（见 enqueueServerMutation 失败分支注释）
const SYNC_RETRY_MS = 10 * 1000
const SYNC_RETRY_MAX = 3
const syncRetryCounts = new Map()

function enqueueServerMutation(wordName, mutation, failureMessage) {
  const epoch = serverMutationEpoch
  const guarded = () => {
    if (epoch !== serverMutationEpoch) return
    return mutation()
  }
  const previous = serverMutationQueue.get(wordName)
  let current
  if (previous) {
    current = previous.catch(() => {}).then(guarded)
  } else {
    try {
      current = Promise.resolve(guarded())
    } catch (error) {
      current = Promise.reject(error)
    }
  }
  serverMutationQueue.set(wordName, current)
  current.then(
    () => {
      syncRetryCounts.delete(wordName)
      if (serverMutationQueue.get(wordName) === current) serverMutationQueue.delete(wordName)
    },
    (error) => {
      console.warn(failureMessage, error)
      if (serverMutationQueue.get(wordName) === current) serverMutationQueue.delete(wordName)
      // 失败重投：离线时本地已加词而服务端没有，若不重试，下次登录
      // syncXxxFromServer 用服务端数据覆盖本地后该词即永久丢失。
      // add/remove 服务端均为幂等 upsert/DELETE，重投安全；每词上限 3 次
      //（超过后等用户对该词的下一次自然操作），登出后的失败由 epoch 拦下不重试
      if (epoch === serverMutationEpoch) {
        const attempts = syncRetryCounts.get(wordName) || 0
        if (attempts < SYNC_RETRY_MAX) {
          syncRetryCounts.set(wordName, attempts + 1)
          setTimeout(() => {
            // 重投前复检 epoch：登出后不重投（重投走新 enqueue 会重新捕获
            // 当前 epoch，仅靠 enqueue 内守卫拦不住旧会话的重试）
            if (epoch !== serverMutationEpoch) return
            enqueueServerMutation(wordName, mutation, failureMessage)
          }, SYNC_RETRY_MS)
        }
      }
    }
  )
  return current
}

// 页面隐藏/关闭时兜底 flush，避免丢最近 2s 的变更
if (typeof window !== 'undefined') {
  const flushAll = () => {
    if (!persistDirty) return
    persistNow()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushAll()
  })
  window.addEventListener('pagehide', flushAll)
  window.addEventListener('beforeunload', flushAll)
}

export async function enrichReadingWordBook() {
  // 空本早退（免得为空词本白拉一次合并索引）
  if ((getReadingWordBook().words || []).length === 0) return

  const map = await buildDictWordMap()
  // await 之后重读缓存：期间可能有新增词（用 await 前的快照回写会把它们覆盖掉），
  // 也可能已登出断开（_cache === null 时回写会让旧账号内存态复活）
  if (_cache === null) return
  const words = _cache
  let changed = false

  const enriched = words.map((w) => {
    const hasPhonetic = w.usphone || w.ukphone || w.us || w.uk
    const hasTrans = Array.isArray(w.trans) ? w.trans.length > 0 : w.trans
    if (hasPhonetic && hasTrans) return w

    const lookup = findWordInMap(w.name, map)
    if (!lookup) return w

    changed = true
    return {
      ...w,
      usphone: w.usphone || lookup.usphone,
      ukphone: w.ukphone || lookup.ukphone,
      us: w.us || lookup.us,
      uk: w.uk || lookup.uk,
      trans: hasTrans ? w.trans : lookup.trans,
      notation: w.notation || lookup.notation,
    }
  })

  if (changed) {
    _cache = enriched
    persistNow()
    if (isMigrated()) {
      // 低频启动操作，全量镜像重建 IDB（与 syncXxxFromServer 的清空重建语义一致）
      idbBulkPut('readingWords', enriched).catch((e) =>
        console.warn('[IDB] readingWords bulkPut failed:', e)
      )
    }
    // 登录同步未完成时跳过整本上推：本地缓存的归属未确认（可能是上一账号残留）
    if (syncedFromServer) {
      replaceWordBook('reading', enriched).catch((e) =>
        console.warn('Sync enriched reading words failed:', e)
      )
    } else {
      console.warn('Skip replaceWordBook: 登录同步未完成，本地缓存归属未确认')
    }
  }
}

export function getReadingWordBook() {
  ensureCache()
  return { words: _cache }
}

export function addToReadingWordBook(wordInfo) {
  try {
    ensureCache()
    const existingIndex = _cache.findIndex((w) => w.name === wordInfo.name)
    if (existingIndex !== -1) {
      _cache[existingIndex] = {
        ..._cache[existingIndex],
        ...wordInfo,
        addTime: _cache[existingIndex].addTime || Date.now(),
      }
      if (isMigrated()) pendingIdbPuts.set(wordInfo.name, _cache[existingIndex])
    } else {
      const entry = { ...wordInfo, addTime: Date.now() }
      _cache.unshift(entry)
      if (isMigrated()) pendingIdbPuts.set(wordInfo.name, entry)
    }
    schedulePersist()
    enqueueServerMutation(
      wordInfo.name,
      () => addWordToBook('reading', wordInfo),
      'Sync reading add failed:'
    )
  } catch (e) {
    console.error('Failed to add to reading word book:', e)
  }
}

export function removeFromReadingWordBook(wordName) {
  try {
    ensureCache()
    _cache = _cache.filter((w) => w.name !== wordName)
    // 先丢弃待写批次中的同词条目，避免 bulk put 迟到把刚删的词写回
    pendingIdbPuts.delete(wordName)
    schedulePersist()
    if (isMigrated()) {
      idbDelete('readingWords', wordName).catch((e) =>
        console.warn('[IDB] readingWords delete failed:', e)
      )
    }
    enqueueServerMutation(
      wordName,
      () => removeWordFromBook('reading', wordName),
      'Sync reading remove failed:'
    )
  } catch (e) {
    console.error('Failed to remove from reading word book:', e)
  }
}

export function isInReadingWordBook(wordName) {
  const data = getReadingWordBook()
  return (data.words || []).some((w) => w.name === wordName)
}

export function getReadingWordBookCount() {
  return getReadingWordBook().words?.length || 0
}

// 登出时断开当前会话内存态：先 flush 把 2s 防抖窗口内未落盘的变更写完
// （写的仍是本账号自己的 key），再清空内存缓存与定时器（下次读取时重新从
// localStorage bootstrap）。不删除 localStorage/IDB 里的用户数据本身。
export function resetReadingWordBookCache() {
  if (_cache !== null) persistNow()
  serverMutationEpoch++
  syncedFromServer = false
  persistDirty = false
  _cache = null
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  pendingIdbPuts.clear()
  syncRetryCounts.clear()
}

const CHAPTER_SIZE = 25

export function loadReadingWordBookAsDictionary() {
  const data = getReadingWordBook()
  const words = data.words || []

  if (words.length === 0) {
    return {
      name: '阅读词本',
      description: '语境中积累的词汇',
      chapters: [],
    }
  }

  const chapters = []
  for (let i = 0; i < words.length; i += CHAPTER_SIZE) {
    const chunk = words.slice(i, i + CHAPTER_SIZE)
    const chapterIndex = Math.floor(i / CHAPTER_SIZE)
    chapters.push({
      id: chapterIndex,
      name: `第 ${chapterIndex + 1} 章`,
      words: chunk.map((w) => ({
        name: w.name,
        trans: w.trans,
        notation: w.notation,
        usphone: w.usphone,
        ukphone: w.ukphone,
        us: w.us,
        uk: w.uk,
      })),
    })
  }

  return {
    name: '阅读词本',
    description: '语境中积累的词汇',
    chapters,
  }
}

export async function syncReadingWordBookFromServer() {
  const epoch = serverMutationEpoch
  try {
    const data = await fetchWordBook('reading')
    // 登出发生在 await 期间：迟到的响应不得写回已断开的内存态（跨账号污染）
    if (epoch !== serverMutationEpoch) return
    syncedFromServer = true
    // 服务端数据是权威版本：取消本地待写批次，直接覆盖落盘
    pendingIdbPuts.clear()
    _cache = data.words || []
    persistNow()
    if (isMigrated()) {
      await idbClear('readingWords')
      await idbBulkPut('readingWords', _cache)
    }
  } catch (e) {
    console.warn('Sync reading word book from server failed:', e)
  }
}
