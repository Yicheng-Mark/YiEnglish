import {
  apiFetchReviewCards,
  apiUpsertReviewCards,
  apiAddReviewCard,
  apiDeleteReviewCard,
} from '../lib/api-review'
import { idbClear, idbBulkPut, idbDelete } from './idb.js'
import { buildDictWordMap, getDictWordMapSync } from './dictWordMap.js'

const STORAGE_KEY = 'lingoforge_review_cards'
const DAY_MS = 24 * 60 * 60 * 1000
const CHAPTER_SIZE = 25

// 内存缓存：{ [wordName]: cardObj }
let _cache = null

// 同一单词的服务端写操作必须保持用户操作顺序。HTTP 请求即使按 add/upsert → delete
// 发起，也可能在服务端乱序完成，导致较慢的旧写入在删除后把卡片“复活”。
// 队列为空时直接调用 mutation，保持首次同步请求仍在当前调用栈中启动。
const serverMutationQueue = new Map()
// 会话代号：登出重置后自增，排队中尚未执行的旧会话 mutation 直接丢弃
let serverMutationEpoch = 0

// 服务端写失败重试参数（见 enqueueServerMutation 失败分支注释）
const SYNC_RETRY_MS = 10 * 1000
const SYNC_RETRY_MAX = 3
const syncRetryCounts = new Map()

function enqueueServerMutation(wordName, mutation, failureMessage) {
  const epoch = serverMutationEpoch
  // 登出重置后仍在排队的 mutation 属于旧会话，跳过执行避免写进新账号
  const guardedMutation = () => {
    if (epoch !== serverMutationEpoch) return
    return mutation()
  }
  const previous = serverMutationQueue.get(wordName)
  let current
  if (previous) {
    current = previous.catch(() => {}).then(guardedMutation)
  } else {
    try {
      current = Promise.resolve(guardedMutation())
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
      // 失败重投：离线复习的 SM-2 进度若不重试，下次登录 syncReviewCardsFromServer
      // 用服务端数据覆盖本地后即回档。upsert/delete 服务端幂等，重投安全；
      // 每词上限 3 次，登出后的失败由 epoch 拦下不重试
      if (epoch === serverMutationEpoch) {
        const attempts = syncRetryCounts.get(wordName) || 0
        if (attempts < SYNC_RETRY_MAX) {
          syncRetryCounts.set(wordName, attempts + 1)
          setTimeout(() => {
            // 重投前复检 epoch：登出后不重投（重投走新 enqueue 会重新捕获当前 epoch）
            if (epoch !== serverMutationEpoch) return
            enqueueServerMutation(wordName, mutation, failureMessage)
          }, SYNC_RETRY_MS)
        }
      }
    }
  )
  return current
}

// 迁移标志单向置位：正缓存——读到 true 后不再碰 localStorage（每词完成的热路径免读）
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
    const data = saved ? JSON.parse(saved) : null
    // 老版本格式/半损坏数据可能是数组或缺 cards 字段：兜底为空表，
    // 否则消费端 Object.values(undefined) 抛 TypeError 会让 Home 整页崩
    _cache =
      data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      data.cards &&
      typeof data.cards === 'object'
        ? data.cards
        : {}
  } catch {
    _cache = {}
  }
}

// --- 落盘 debounce：内存为唯一数据源（读立即可见），全量 stringify 节流写 ---
// 打字时每个新词都会走 addWordToReview，若每次都全量 stringify + localStorage.setItem，
// 复习卡积累后会明显卡顿（见 errorBook.js 同类优化）。
const PERSIST_DEBOUNCE_MS = 2000
let persistTimer = null
// 有未落盘变更才写：pagehide/visibilitychange 兜底在无变更时跳过，避免白做一次全量 stringify
let persistDirty = false

// IDB 写入合批（对齐 errorBook 的 pendingIdbPuts→idbBulkPut 模式）：打字/复习
// 热路径逐词 idbPut 会排队 IDB 事务，连续完成多词时抖动输入延迟。Map 的 value
// 是 _cache 内卡片的引用，原地修改后 flush 天然拿到最新值；同一词多次更新只落一条
const pendingIdbPuts = new Map()

function flushIdbPuts() {
  if (pendingIdbPuts.size === 0) return
  const values = Array.from(pendingIdbPuts.values())
  pendingIdbPuts.clear()
  idbBulkPut('reviewCards', values).catch((e) =>
    console.warn('[IDB] reviewCards bulk put failed:', e)
  )
}

function writeStorageNow() {
  // _cache === null（登出断开）时不得落盘（照 errorBook 的守卫口径）：
  // 修复前 ensureCache 会把已断开的内存态重新 bootstrap 回来再原样写盘
  if (_cache === null) return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ cards: _cache }))
    persistDirty = false
  } catch {}
  // 与 localStorage 共用同一个 2s debounce 批次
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

// 页面隐藏/关闭时兜底 flush，避免丢最近 2s 的复习卡
if (typeof window !== 'undefined') {
  const flushIfDirty = () => {
    if (persistDirty) persistNow()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushIfDirty()
  })
  window.addEventListener('pagehide', flushIfDirty)
}

function getCards() {
  ensureCache()
  return { cards: _cache }
}

export function addWordToReview(wordName, dictId) {
  try {
    const card = {
      wordName,
      dictId,
      nextReview: Date.now() + DAY_MS,
      interval: 1,
      easeFactor: 2.5,
      repetitions: 0,
      lastReviewAt: null,
      lastQuality: null,
    }

    ensureCache()
    if (_cache[wordName]) return
    _cache[wordName] = card
    if (isMigrated()) {
      pendingIdbPuts.set(wordName, card)
    }
    schedulePersist()

    enqueueServerMutation(
      wordName,
      () => apiAddReviewCard(wordName, dictId),
      'Sync review add failed:'
    )
  } catch (e) {
    console.error('Failed to add word to review:', e)
  }
}

export function updateReviewCard(wordName, quality) {
  try {
    const data = getCards()
    const card = data.cards[wordName]
    if (!card) return

    // legacy 卡片可能缺字段，解构补默认值避免 NaN 扩散。interval 默认 1 而非 0：
    // 0 会让 repetitions>=2 的卡走 0*EF=0 → 永远到期（每天出现在到期列表，永不毕业）
    let { interval = 1, easeFactor = 2.5, repetitions = 0 } = card

    if (quality >= 3) {
      repetitions += 1
      // 标准 SM-2 EF 更新：q=5 → +0.1，q=4 → 不变，q=3 → -0.14，下限 1.3
      easeFactor = Math.max(1.3, easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)))
      if (repetitions === 1) interval = 1
      else if (repetitions === 2) interval = 6
      // Math.max(1, ...)：库存里已落库的 interval=0 脏值不至于再次归零
      else interval = Math.max(1, Math.round(interval * easeFactor))
    } else {
      repetitions = 0
      interval = 1
    }

    card.interval = interval
    card.easeFactor = easeFactor
    card.repetitions = repetitions
    card.lastReviewAt = Date.now()
    card.lastQuality = quality
    card.nextReview = Date.now() + interval * DAY_MS

    // card 是 _cache 内的引用，上面的变更已直接反映到内存
    if (isMigrated()) {
      pendingIdbPuts.set(wordName, card)
    }
    schedulePersist()

    const payload = [
      {
        wordName,
        dictId: card.dictId,
        nextReview: card.nextReview,
        interval,
        easeFactor,
        repetitions,
        lastReviewAt: card.lastReviewAt,
        lastQuality: quality,
      },
    ]
    enqueueServerMutation(
      wordName,
      () => apiUpsertReviewCards(payload),
      'Sync review update failed:'
    )
  } catch (e) {
    console.error('Failed to update review card:', e)
  }
}

export function removeFromReviewCards(wordName) {
  try {
    ensureCache()
    if (!_cache[wordName]) return
    delete _cache[wordName]
    // 先丢弃待写批次中的同词条目，避免 bulk put 迟到把刚删的卡写回
    pendingIdbPuts.delete(wordName)
    // 删除是破坏性操作，立即落盘避免防抖窗口内进程退出导致复活
    persistNow()
    if (isMigrated()) {
      idbDelete('reviewCards', wordName).catch((e) =>
        console.warn('[IDB] reviewCards delete failed:', e)
      )
    }
    enqueueServerMutation(
      wordName,
      () => apiDeleteReviewCard(wordName),
      'Sync review delete failed:'
    )
  } catch (e) {
    console.error('Failed to remove review card:', e)
  }
}

// 到期卡是否有出题资格：词典里查得到非空释义（与 getDueReviewWords 的过滤同一条
// 件）。徽标（Home/WordBooks/ReviewSetup）与实际出题共用此口径，否则查不到释义的
// 卡永远无法作答、SM-2 永不推进，徽标残留虚数且点进去「无词可复习」。
function isCardCovered(card, map) {
  if (!map) return true // 词表缓存未构建（会话早期）：按历史行为不排除
  const lookup = map.get(card.wordName.toLowerCase())
  return !!(lookup && Array.isArray(lookup.trans) && lookup.trans.length > 0)
}

export function getDueReviewCount() {
  const data = getCards()
  const now = Date.now()
  const map = getDictWordMapSync()
  return Object.values(data.cards).filter((c) => c.nextReview <= now && isCardCovered(c, map))
    .length
}

export function getTotalReviewCount() {
  const data = getCards()
  return Object.keys(data.cards).length
}

// 登出时断开当前会话内存态：清空内存缓存，并丢弃服务端写队列中尚未执行的
// 旧会话 mutation（epoch 变化后直接跳过），避免旧账号的写入推进新账号。
// 不删除 localStorage/IDB 里的用户数据本身，仅取消尚未落盘的防抖定时器。
export function resetReviewCardsCache() {
  // 先 flush 本地把 2s 防抖窗口内未落盘的卡片写完（写的仍是本账号自己的 key），
  // 再断开内存态；服务端增量维持丢弃（登出请求已清 cookie，推了也只会 401）
  if (_cache !== null) persistNow()
  persistDirty = false
  _cache = null
  // 待写 IDB 批次属于旧会话，丢弃避免迟到的 bulk put 写回新会话
  pendingIdbPuts.clear()
  serverMutationEpoch++
  serverMutationQueue.clear()
  syncRetryCounts.clear()
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
}

export async function getDueReviewWords() {
  const data = getCards()
  const now = Date.now()
  const dueCards = Object.values(data.cards)
    .filter((c) => c.nextReview <= now)
    .sort((a, b) => a.nextReview - b.nextReview)

  if (dueCards.length === 0) return []

  const map = await buildDictWordMap()
  // 词典覆盖缺口防御（条件与 getDueReviewCount 的 isCardCovered 同源）：查不到
  // 释义（或 trans 为空）的词不出题——选择题会渲染出空白题干/空白选项。
  // 卡片保留：将来词典/索引重新覆盖到该词后仍会正常到期出题
  return dueCards
    .filter((card) => isCardCovered(card, map))
    .map((card) => {
      const lookup = map.get(card.wordName.toLowerCase())
      return {
        name: card.wordName,
        trans: lookup.trans,
        notation: lookup.notation || '',
        usphone: lookup.usphone || '',
        ukphone: lookup.ukphone || '',
        us: lookup.us || '',
        uk: lookup.uk || '',
      }
    })
}

export async function loadReviewAsDictionary() {
  const words = await getDueReviewWords()

  if (words.length === 0) {
    return {
      name: '复习计划',
      description: '间隔重复复习',
      chapters: [],
    }
  }

  const chapters = []
  for (let i = 0; i < words.length; i += CHAPTER_SIZE) {
    const chunk = words.slice(i, i + CHAPTER_SIZE)
    const idx = Math.floor(i / CHAPTER_SIZE)
    chapters.push({
      id: idx,
      name: `第 ${idx + 1} 章`,
      words: chunk,
    })
  }

  return {
    name: '复习计划',
    description: '间隔重复复习',
    chapters,
  }
}

export async function syncReviewCardsFromServer() {
  const epoch = serverMutationEpoch
  try {
    const data = await apiFetchReviewCards()
    // 登出发生在 await 期间：迟到的响应不得写回已断开的内存态（跨账号污染）
    if (epoch !== serverMutationEpoch) return
    const cards =
      data && typeof data === 'object' && data.cards && typeof data.cards === 'object'
        ? data.cards
        : {}
    // 服务端数据是权威版本：覆盖内存并取消待写的防抖，直接落盘
    _cache = cards
    pendingIdbPuts.clear()
    persistNow()
    if (isMigrated()) {
      const items = Object.values(_cache)
      await idbClear('reviewCards')
      await idbBulkPut('reviewCards', items)
    }
  } catch (e) {
    console.warn('Sync review cards from server failed:', e)
  }
}
