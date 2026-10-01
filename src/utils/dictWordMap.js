// 词典词表 Map 的共享构建器。
// 原实现曾在 reviewCards / corpusWordBook / readingWordBook 三处逐字重复，
// 抽出为单一模块；并发调用共享同一次加载，全部词典加载失败时不缓存（下次调用可重试）。
//
// 数据源：优先拉取 scripts/gen-word-index.mjs 预生成的合并索引 word-index.json
//（单请求替代词典的全量下载与主线程解析，去重后体积约为源词典的 1/3）。
// 索引缺失/损坏时回退旧全量路径，保证与词典 JSON 的部署节奏不同步时功能不受影响。
import { loadDictionary } from './loadDictionary.js'
import { fetchWithAuth } from '../lib/api'

// 25 部词典全量白名单（= meta.js 注册的全部词库，顺序同注册序）。此前只列 18 部主
// 词典，漏了 7 部专业词典：索引里约 39% 的词条只存在于专业词典，复习计划词本
// （存词名+dictId，出题时反查释义）取不到 trans → 选择题出现空白题干/空白选项。
// 导出共享：阅读页（ArticleDetail）与语料播放器（CorpusPlayerContext）曾各自手抄
// 一份更短的白名单，专业词在这两处查词拿到空释义——修一处漏两次的根源。
export const DICT_IDS = [
  'junior',
  'zhongkao',
  'senior',
  'gaokao',
  'cet4',
  'cet4freq',
  'cet6',
  'cet6freq',
  'tem4',
  'tem8',
  'ielts',
  'ieltsfreq',
  'toefl',
  'toeflfreq',
  'sat',
  'postgraduate',
  'postgraduateCore',
  'programmer',
  'nautical',
  'marine_engineering',
  'automotive',
  'electrician',
  'business',
  'foreign_trade',
  'chef',
]

let dictWordMap = null
let loadingPromise = null

// —— 合并索引（word-index.json）路径 ——————————————————————

let wordIndexCache = null
let wordIndexPending = null
// 会话代号：登出/账号切换时递增，在途的索引请求迟到后不再写缓存
//（索引经认证下发，体验号拿裁剪版、正式号拿全量，跨账号沿用旧缓存会拿错数据）
let wordIndexEpoch = 0

// 拉取预生成索引。模块级缓存：语料播放器/共享词表/首页搜索/阅读页共享同一次 fetch + parse。
// 经 /api/dictionaries 认证下发：正式账号拿全量 word-index.json，体验用户由服务端
// 换发体验版 word-index-trial.json（对前端透明，路径不变）。
// fetchInit 透传给底层 fetch：WordIndexWarmer 空闲预热传 { priority: 'low' }，
// 避免全量 6.5MB 下载挤占弱网下并发抵达的关键请求（实测 Fast 3G 下争抢使并发
// 词典请求慢 1.8x）；真实消费方不传，保持默认优先级。去重语义：warmer 先起的
// low 优先级在途请求，后来的消费方直接加入（好过再发一次全量下载）。
export function loadWordIndex(fetchInit) {
  if (wordIndexCache) return Promise.resolve(wordIndexCache)
  if (wordIndexPending) return wordIndexPending
  const epoch = wordIndexEpoch
  wordIndexPending = (async () => {
    const res = await fetchWithAuth(
      `${import.meta.env.BASE_URL}api/dictionaries/word-index.json`,
      fetchInit
    )
    if (!res.ok) throw new Error(`Failed to load word-index: ${res.status}`)
    const data = await res.json()
    // 登出发生在 await 期间：迟到的响应属于旧会话身份，丢弃
    if (epoch !== wordIndexEpoch) throw new Error('word-index aborted by session reset')
    // 形状校验：必须是普通对象。404 页面 HTML / 意外 JSON / 空数组都在这里失败 → 走 fallback
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('word-index.json 结构非法')
    }
    wordIndexCache = data
    return data
  })()
  // 失败不缓存（含索引文件未部署的 404），后续调用重试或直接走 fallback
  wordIndexPending.catch(() => {
    wordIndexPending = null
  })
  return wordIndexPending
}

// 索引条目 → 与原词典 word 对象同构的字段子集。
// 消费方（findWordInMap / WordPopup / enrich*）只读 name/usphone/ukphone/us/uk/trans。
export function indexEntryToWord(key, entry) {
  const word = { name: entry.name || key, trans: entry.trans }
  if (entry.usphone) word.usphone = entry.usphone
  if (entry.ukphone) word.ukphone = entry.ukphone
  if (entry.us) word.us = entry.us
  if (entry.uk) word.uk = entry.uk
  return word
}

// 该词是否被 dictIds 中的任一词典收录（entry.alt 时 dictIds 不含 alt 侧词典，
// 但 alt 仅出现在「主词典是该消费方没有的 postgraduateCore」场景，见生成脚本说明）
function entryCoversDict(entry, dictIdSet) {
  return Array.isArray(entry.dictIds) && entry.dictIds.some((id) => dictIdSet.has(id))
}

// 从合并索引构建词表 Map：只收录 DICT_IDS 白名单词典中的词，条目字段即索引主条目
//（首个含词词典胜出，与旧路径 first-wins 语义一致）
export function buildDictWordMapFromIndex(index) {
  const dictIdSet = new Set(DICT_IDS)
  const map = new Map()
  for (const key in index) {
    const entry = index[key]
    if (!entry || typeof entry !== 'object' || !entryCoversDict(entry, dictIdSet)) continue
    map.set(key, indexEntryToWord(key, entry))
  }
  return map
}

// 旧实现：全量拉取 18 部词典按迭代序 first-wins 合并。
// 保留导出：既作 word-index.json 不可用时的 fallback，也供「索引优先级与旧路径等价」测试对拍。
export async function buildDictWordMapFromDicts() {
  // 并行加载，且经 loadDictionary 复用全局缓存（与打字页/首页搜索共享，避免重复下载与解析）
  const dicts = await Promise.all(DICT_IDS.map((id) => loadDictionary(id).catch(() => null)))
  const map = new Map()
  for (const dict of dicts) {
    dict?.chapters?.forEach((ch) => {
      ch.words?.forEach((w) => {
        // first-wins：核心词典排在 freq 高频词表之前，超高频常用词保留核心词典的完整释义
        if (w?.name && !map.has(w.name.toLowerCase())) map.set(w.name.toLowerCase(), w)
      })
    })
  }
  return map
}

export function buildDictWordMap() {
  if (dictWordMap) return dictWordMap
  if (loadingPromise) return loadingPromise

  loadingPromise = (async () => {
    try {
      // 优先单请求合并索引
      const index = await loadWordIndex()
      const map = buildDictWordMapFromIndex(index)
      if (map.size > 0) dictWordMap = map
      return map
    } catch {
      // 回退旧全量路径（内部含「全失败不缓存」的既有语义）
      const map = await buildDictWordMapFromDicts()
      if (map.size > 0) dictWordMap = map
      return map
    }
  })().finally(() => {
    loadingPromise = null
  })

  return loadingPromise
}

// 同步读取已构建的词表缓存：构建未发生/失败时返回 null。
// 供同步代码（如 reviewCards.getDueReviewCount 的到期徽标）在缓存就位后
// 与异步路径（getDueReviewWords）共用同一套「词典覆盖」判断，保持口径一致；
// 未就位时调用方按无缓存口径处理（等同历史行为）。
export function getDictWordMapSync() {
  return dictWordMap
}

// —— 阅读页查词 Map 的持有者 ——————————————————————
// ArticleDetail 构建的 3 万词条 Map 缓存在模块级（往返文章页免重建，主线程数十毫秒）。
// 持有者放本模块而非页面文件：AuthContext 登出时要 reset 它，直接 import 页面文件
// 会把懒加载的阅读模块拽进主 bundle（无循环依赖，但破坏代码分割）。Map 构建自
// 按身份下发的 word-index（体验版裁剪），随 resetDictWordMapCache 一并失效
let articleWordMapCache = null

export function getArticleWordMapCache() {
  return articleWordMapCache
}

export function setArticleWordMapCache(map) {
  articleWordMapCache = map
}

// 登出/账号切换时清空词表与索引缓存：索引与词典均经认证下发，跨账号沿用
// 旧缓存会把上一个账号（如体验号裁剪版）的数据喂给新会话。下次使用时重新拉取
export function resetDictWordMapCache() {
  wordIndexEpoch++
  dictWordMap = null
  wordIndexCache = null
  wordIndexPending = null
  articleWordMapCache = null
}
