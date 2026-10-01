import { idbPut, idbDelete } from './idb.js'

const PROGRESS_KEY = 'lf_progress'
// 进度属主标记：lf_progress 与账号绑定。同浏览器登出换号时，盘上数据若
// 属于其他账号，ensureCache 视为空——否则上一账号的进度会经 ChapterSelect
// 的 max 合并永久压进新账号（词本类由登录时服务端覆盖式下拉防串，进度没有
// 覆盖下拉，走属主隔离）。无标记的存量数据视为本人（升级路径，首次落盘即打标）
const OWNER_KEY = 'lf_progress_owner'
let _owner = null

// 内存缓存：{ "dictId:chapterId": [word1, word2] }
// 打字时每完成一个单词都会走 saveLocalProgress，若每次都全量 stringify +
// localStorage.setItem，进度积累后会明显卡顿（见 errorBook.js 同类优化）。
// 变更先改内存（读立即可见），再节流落盘/写 IDB。
let _cache = null

// 迁移标志单向置位：正缓存——读到 true 后不再碰 localStorage（每词完成的热路径免读）
let migratedCache = false
function isMigrated() {
  if (migratedCache) return true
  migratedCache = localStorage.getItem(PROGRESS_KEY + '_migrated') === '1'
  return migratedCache
}

function ensureCache() {
  if (_cache !== null) return
  try {
    const raw = localStorage.getItem(PROGRESS_KEY)
    // 无标记（存量数据/未绑定身份）视为本人：仅当标记存在且属于其他账号时才隔离
    const storedOwner = localStorage.getItem(OWNER_KEY)
    if (raw && _owner !== null && storedOwner !== null && storedOwner !== _owner) {
      // 盘上进度属于其他账号：不 bootstrap 给当前账号
      _cache = {}
    } else {
      _cache = raw ? JSON.parse(raw) : {}
    }
  } catch {
    _cache = {}
  }
}

// --- 落盘 debounce：localStorage 全量写 + IDB 增量 put 合并为同一次刷盘 ---
const PERSIST_DEBOUNCE_MS = 2000
let persistTimer = null
// 有未落盘变更才写：pagehide/visibilitychange 兜底在无变更时跳过，避免白做一次全量 stringify
let persistDirty = false
const pendingIdbKeys = new Set()

function writeStorageNow() {
  // _cache === null（登出断开/本会话从未触碰）时不得落盘（照 errorBook 的守卫口径）：
  // 修复前 ensureCache 会把已断开的内存态重新 bootstrap 回来再原样写盘
  if (_cache === null) return
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(_cache))
    // 落盘同步打属主标记：下次登出换号时按标记判定归属
    if (_owner !== null) localStorage.setItem(OWNER_KEY, _owner)
    persistDirty = false
  } catch (e) {
    console.warn('[localProgress] persist error', e)
  }
}

function flushIdbPuts() {
  if (pendingIdbKeys.size === 0) return
  ensureCache()
  for (const key of pendingIdbKeys) {
    idbPut('progress', { dictChapter: key, words: _cache[key] || [] }).catch((e) =>
      console.warn('[IDB] progress put failed:', e)
    )
  }
  pendingIdbKeys.clear()
}

function schedulePersist(idbKey) {
  persistDirty = true
  if (idbKey) pendingIdbKeys.add(idbKey)
  if (persistTimer) return
  persistTimer = setTimeout(() => {
    persistTimer = null
    writeStorageNow()
    flushIdbPuts()
  }, PERSIST_DEBOUNCE_MS)
}

function persistNow() {
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  writeStorageNow()
  flushIdbPuts()
}

// 页面隐藏/关闭时兜底 flush，避免丢最近 2s 的进度
if (typeof window !== 'undefined') {
  const flushAll = () => {
    if (persistDirty) persistNow()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushAll()
  })
  window.addEventListener('pagehide', flushAll)
}

export function saveLocalProgress(dictId, chapterId, words) {
  try {
    const key = `${dictId}:${chapterId}`
    ensureCache()
    if (!_cache[key]) _cache[key] = []
    const set = new Set(_cache[key])
    for (const w of words) set.add(w)
    _cache[key] = [...set]
    // 仅迁移模式写 IDB；未迁移模式保持只写 localStorage
    schedulePersist(isMigrated() ? key : null)
  } catch (e) {
    console.warn('[localProgress] save error', e)
  }
}

export function getLocalProgress(dictId) {
  try {
    ensureCache()
    const chapters = {}
    for (const [key, words] of Object.entries(_cache)) {
      if (key.startsWith(`${dictId}:`)) {
        const chapterId = key.split(':')[1]
        chapters[chapterId] = words.length
      }
    }
    return chapters
  } catch (e) {
    console.warn('[localProgress] read error', e)
    return {}
  }
}

// 登出时断开当前会话内存态：清空内存缓存与待落盘队列（不删 localStorage/IDB
// 数据本身，仅取消尚未落盘的防抖定时器，避免旧会话的内存进度推进新会话）
export function resetLocalProgressCache() {
  // 先 flush 本地把 2s 防抖窗口内未落盘的进度写完（写的仍是本账号自己的 key），
  // 再断开内存态（服务端进度另有 completedBuffer 合批，由 useProgressSync 自行处理）
  if (_cache !== null) persistNow()
  persistDirty = false
  _cache = null
  // 解绑属主：下次 bindLocalProgressOwner（登录/会话恢复）重新绑定
  _owner = null
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  pendingIdbKeys.clear()
}

// 登录/会话恢复成功后绑定进度属主（AuthContext syncWordBooksFromServer 调用）：
// 盘上数据属于其他账号时立即清空并打上当前账号标记，关闭「旧数据无标记被
// 下一账号沿用」的窗口；同账号重绑则原样保留（断网期间的本地进度靠 max 合并找回）
export function bindLocalProgressOwner(ownerId) {
  _owner = ownerId == null ? null : String(ownerId)
  if (_owner === null) return
  ensureCache()
  persistNow()
}

// 重置某词库的全部本地进度（ChapterSelect「重置进度」用）：
// 内存 + localStorage + IDB 三处同步清理，避免数据源不一致
export function clearLocalProgress(dictId) {
  try {
    ensureCache()
    const idbKeys = []
    for (const key of Object.keys(_cache)) {
      if (key.startsWith(`${dictId}:`)) {
        idbKeys.push(key)
        delete _cache[key]
      }
    }
    persistNow()
    if (isMigrated()) {
      for (const key of idbKeys) {
        idbDelete('progress', key).catch((e) => console.warn('[IDB] progress delete failed:', e))
      }
    }
  } catch (e) {
    console.warn('[localProgress] clear error', e)
  }
}
