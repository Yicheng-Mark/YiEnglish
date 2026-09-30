import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchProgress, parseJsonResponse, resetProgress, saveProgress } from './api'
import {
  addWordToBook,
  clearWordBook,
  fetchWordBook,
  removeWordFromBook,
  replaceWordBook,
} from './api-wordbooks'
import {
  apiAddReviewCard,
  apiDeleteReviewCard,
  apiFetchReviewCards,
  apiResetReviewCards,
  apiUpsertReviewCards,
} from './api-review'
import { fetchSettings, updateSettings } from './api-settings'
import { fetchFavoriteDicts, toggleFavoriteDict } from './api-favorites'

function makeResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(body),
  }
}

const wrapperCalls = [
  ['fetchProgress', () => fetchProgress('cet4')],
  ['saveProgress', () => saveProgress('cet4', 1, ['hello'])],
  ['resetProgress', () => resetProgress('cet4')],
  ['fetchWordBook', () => fetchWordBook('errors')],
  ['addWordToBook', () => addWordToBook('errors', { name: 'hello' })],
  ['removeWordFromBook', () => removeWordFromBook('errors', 'hello')],
  ['clearWordBook', () => clearWordBook('errors')],
  ['replaceWordBook', () => replaceWordBook('errors', [{ name: 'hello' }])],
  ['apiFetchReviewCards', () => apiFetchReviewCards()],
  ['apiAddReviewCard', () => apiAddReviewCard('hello', 'cet4')],
  ['apiDeleteReviewCard', () => apiDeleteReviewCard('ice cream')],
  ['apiUpsertReviewCards', () => apiUpsertReviewCards([{ wordName: 'hello' }])],
  ['apiResetReviewCards', () => apiResetReviewCards()],
  ['fetchSettings', () => fetchSettings()],
  ['updateSettings', () => updateSettings({ dailyGoal: 20 })],
  ['fetchFavoriteDicts', () => fetchFavoriteDicts()],
  ['toggleFavoriteDict', () => toggleFavoriteDict('cet4')],
]

let fetchMock

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('parseJsonResponse', () => {
  it('returns the parsed body for a successful response', async () => {
    const payload = { success: true }

    await expect(parseJsonResponse(makeResponse(payload))).resolves.toBe(payload)
  })

  it('uses the HTTP status when an unsuccessful response is not valid JSON', async () => {
    const response = makeResponse(null, 502)
    response.json.mockRejectedValueOnce(new SyntaxError('Unexpected token'))

    await expect(parseJsonResponse(response)).rejects.toThrow('请求失败 (502)')
  })
})

describe('JSON API wrappers', () => {
  it.each(wrapperCalls)(
    '%s rejects a non-2xx response with the server error',
    async (_name, call) => {
      fetchMock.mockResolvedValueOnce(makeResponse({ error: '同步失败' }, 500))

      await expect(call()).rejects.toThrow('同步失败')
      expect(fetchMock).toHaveBeenCalledTimes(1)
    }
  )

  it('apiDeleteReviewCard 对路径中的空格等字符编码', async () => {
    fetchMock.mockResolvedValueOnce(makeResponse({ success: true }))

    await expect(apiDeleteReviewCard('ice cream')).resolves.toEqual({ success: true })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/review/ice%20cream',
      expect.objectContaining({ method: 'DELETE' })
    )
  })
})

// 逐封装断言 URL / method / body 形状（对齐 api-admin.test.js 惯例）：
// 后端路由按 method 分发，这里钉住每个封装的请求契约，防止重构时静默漂移
describe('JSON API wrappers · 请求形状', () => {
  function lastCall() {
    return fetchMock.mock.calls[fetchMock.mock.calls.length - 1]
  }

  function expectJsonBody(options, expected) {
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(options.credentials).toBe('include')
    expect(JSON.parse(options.body)).toEqual(expected)
  }

  it('progress 封装：GET/:dictId、POST keepalive、DELETE', async () => {
    fetchMock.mockResolvedValue(makeResponse({}))

    await fetchProgress('cet4')
    let [url, options] = lastCall()
    expect(url).toBe('/api/progress/cet4')
    expect(options.method).toBeUndefined()

    await saveProgress('cet4', 1, ['hello'])
    ;[url, options] = lastCall()
    expect(url).toBe('/api/progress')
    expect(options.method).toBe('POST')
    expect(options.keepalive).toBe(true) // 卸载兜底 flush 依赖 keepalive 存活
    expectJsonBody(options, { dictId: 'cet4', chapterId: 1, words: ['hello'] })

    await resetProgress('cet4')
    ;[url, options] = lastCall()
    expect(url).toBe('/api/progress/cet4')
    expect(options.method).toBe('DELETE')
  })

  it('favorites 封装：GET 列表、POST toggle', async () => {
    fetchMock.mockResolvedValue(makeResponse({}))

    await fetchFavoriteDicts()
    let [url, options] = lastCall()
    expect(url).toBe('/api/favorites')
    expect(options.method).toBeUndefined()

    await toggleFavoriteDict('cet4')
    ;[url, options] = lastCall()
    expect(url).toBe('/api/favorites/toggle')
    expect(options.method).toBe('POST')
    expectJsonBody(options, { dictId: 'cet4' })
  })

  it('settings 封装：GET、PATCH 部分 updates', async () => {
    fetchMock.mockResolvedValue(makeResponse({}))

    await fetchSettings()
    let [url] = lastCall()
    expect(url).toBe('/api/settings')

    await updateSettings({ dailyGoal: 20, soundEnabled: false })
    const [url2, options] = lastCall()
    expect(url2).toBe('/api/settings')
    expect(options.method).toBe('PATCH')
    expectJsonBody(options, { dailyGoal: 20, soundEnabled: false })
  })

  it('wordbooks 封装：五个端点的 URL/method/body 契约', async () => {
    fetchMock.mockResolvedValue(makeResponse({}))

    await fetchWordBook('error-book')
    let [url, options] = lastCall()
    expect(url).toBe('/api/wordbooks/error-book')
    expect(options.method).toBeUndefined()

    await addWordToBook('error-book', { name: 'hello' })
    ;[url, options] = lastCall()
    expect(url).toBe('/api/wordbooks/error-book')
    expect(options.method).toBe('POST')
    expect(options.keepalive).toBeUndefined() // 默认不带 keepalive
    expectJsonBody(options, { name: 'hello' })

    // keepalive 显式开启时透传（卸载兜底 flush 路径）
    await addWordToBook('error-book', { name: 'hi' }, { keepalive: true })
    ;[url, options] = lastCall()
    expect(options.keepalive).toBe(true)

    await removeWordFromBook('error-book', 'ice cream')
    ;[url, options] = lastCall()
    expect(url).toBe('/api/wordbooks/error-book/ice%20cream')
    expect(options.method).toBe('DELETE')

    await clearWordBook('error-book')
    ;[url, options] = lastCall()
    expect(url).toBe('/api/wordbooks/error-book?clearAll=true')
    expect(options.method).toBe('DELETE')

    await replaceWordBook('error-book', [{ name: 'hello' }])
    ;[url, options] = lastCall()
    expect(url).toBe('/api/wordbooks/error-book')
    expect(options.method).toBe('PUT')
    expectJsonBody(options, { words: [{ name: 'hello' }] })
  })

  it('review 封装：五个端点的 URL/method/body 契约', async () => {
    fetchMock.mockResolvedValue(makeResponse({}))

    await apiFetchReviewCards()
    let [url, options] = lastCall()
    expect(url).toBe('/api/review')
    expect(options.method).toBeUndefined()

    await apiAddReviewCard('hello', 'cet4')
    ;[url, options] = lastCall()
    expect(url).toBe('/api/review/add')
    expect(options.method).toBe('POST')
    expectJsonBody(options, { wordName: 'hello', dictId: 'cet4' })

    await apiUpsertReviewCards([{ wordName: 'hello' }])
    ;[url, options] = lastCall()
    expect(url).toBe('/api/review/upsert')
    expect(options.method).toBe('POST')
    expectJsonBody(options, { cards: [{ wordName: 'hello' }] })

    await apiResetReviewCards()
    ;[url, options] = lastCall()
    expect(url).toBe('/api/review')
    expect(options.method).toBe('DELETE')

    await apiDeleteReviewCard('hello')
    ;[url, options] = lastCall()
    expect(url).toBe('/api/review/hello')
    expect(options.method).toBe('DELETE')
  })

  it('addWordToBook 空 body 词对象也被序列化（空串/0 不丢字段）', async () => {
    fetchMock.mockResolvedValue(makeResponse({ success: true }))

    await addWordToBook('error-book', { name: 'ok', errorCount: 0, note: '' })
    const [, options] = lastCall()
    expectJsonBody(options, { name: 'ok', errorCount: 0, note: '' })
  })
})
