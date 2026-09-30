// 管理后台 API 封装测试：stub 全局 fetch 走真实 apiFetch/parseJsonResponse，
// 逐一断言各封装的 method/path/body 形状、查询串空值过滤，以及非 2xx 错误透传
// （对齐 api-wrappers.test.js 惯例）。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createCodes,
  disableTotp,
  enableTotp,
  fetchAdminAudit,
  fetchAdminCodes,
  fetchAdminUsers,
  fetchTotpStatus,
  markCodeCopied,
  renewSubscription,
  setMaxDevices,
  setupTotp,
  updateCode,
} from './api-admin'

function makeResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(body),
  }
}

let fetchMock

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const wrapperCalls = [
  ['fetchAdminUsers', () => fetchAdminUsers({ page: 1 })],
  ['renewSubscription', () => renewSubscription(7, { hours: 720 })],
  ['setMaxDevices', () => setMaxDevices(7, 3)],
  ['fetchAdminCodes', () => fetchAdminCodes()],
  ['createCodes', () => createCodes({ count: 5 })],
  ['updateCode', () => updateCode(9, { active: 0 })],
  ['markCodeCopied', () => markCodeCopied(9)],
  ['fetchAdminAudit', () => fetchAdminAudit()],
  ['fetchTotpStatus', () => fetchTotpStatus()],
  ['setupTotp', () => setupTotp()],
  ['enableTotp', () => enableTotp('ABC234', '123456')],
  ['disableTotp', () => disableTotp('123456')],
]

describe('admin API 封装', () => {
  it.each(wrapperCalls)('%s 非 2xx 时透传服务端错误', async (_name, call) => {
    fetchMock.mockResolvedValueOnce(makeResponse({ error: '无权限' }, 403))

    await expect(call()).rejects.toThrow('无权限')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('GET 列表接口拼接查询串并过滤 undefined/null/空串', async () => {
    fetchMock.mockResolvedValueOnce(makeResponse({ users: [] }))
    await fetchAdminUsers({ page: 2, q: 'li', expired: undefined, status: null, role: '' })
    expect(fetchMock).toHaveBeenLastCalledWith('/api/admin/users?page=2&q=li', expect.anything())

    fetchMock.mockResolvedValueOnce(makeResponse({ codes: [] }))
    await fetchAdminCodes({ status: 'disabled' })
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/admin/codes?status=disabled',
      expect.anything()
    )
  })

  it('无有效查询参数时路径不带 ? 后缀', async () => {
    fetchMock.mockResolvedValueOnce(makeResponse({ logs: [] }))
    await fetchAdminAudit()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/admin/audit', expect.anything())
  })

  it('renewSubscription POST 到用户订阅端点并携带 JSON body', async () => {
    fetchMock.mockResolvedValueOnce(makeResponse({ success: true }))

    await expect(renewSubscription(42, { hours: 720 })).resolves.toEqual({ success: true })
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/admin/users/42/subscription')
    expect(options.method).toBe('POST')
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(options.credentials).toBe('include')
    expect(JSON.parse(options.body)).toEqual({ hours: 720 })
  })

  it('setMaxDevices 序列化 value（显式 0 不被丢弃）', async () => {
    fetchMock.mockResolvedValueOnce(makeResponse({ success: true }))

    await setMaxDevices(42, 0)
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/admin/users/42/max-devices')
    expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual({ value: 0 })
  })

  it('createCodes POST /api/admin/codes、updateCode PATCH /api/admin/codes/:id', async () => {
    fetchMock.mockResolvedValueOnce(makeResponse({ codes: [] }))
    await createCodes({ count: 5, hours: 720 })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/admin/codes')
    expect(fetchMock.mock.calls[0][1].method).toBe('POST')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ count: 5, hours: 720 })

    fetchMock.mockResolvedValueOnce(makeResponse({ success: true }))
    await updateCode(9, { active: 0 })
    expect(fetchMock.mock.calls[1][0]).toBe('/api/admin/codes/9')
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ active: 0 })

    fetchMock.mockResolvedValueOnce(makeResponse({ ok: true }))
    await markCodeCopied(9)
    expect(fetchMock.mock.calls[2][0]).toBe('/api/admin/codes/9/link-copied')
    expect(fetchMock.mock.calls[2][1].method).toBe('POST')
  })

  it('TOTP 封装：status GET、setup POST 无 body、enable/disable JSON body', async () => {
    fetchMock.mockResolvedValueOnce(makeResponse({ enabled: false }))
    await expect(fetchTotpStatus()).resolves.toEqual({ enabled: false })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/admin/totp/status')
    expect(fetchMock.mock.calls[0][1].method).toBeUndefined()

    fetchMock.mockResolvedValueOnce(makeResponse({ secret: 'ABC234' }))
    await setupTotp()
    expect(fetchMock.mock.calls[1][0]).toBe('/api/admin/totp/setup')
    expect(fetchMock.mock.calls[1][1].method).toBe('POST')
    expect(fetchMock.mock.calls[1][1].body).toBeUndefined()

    fetchMock.mockResolvedValueOnce(makeResponse({ success: true }))
    await enableTotp('ABC234', '123456')
    expect(fetchMock.mock.calls[2][0]).toBe('/api/admin/totp/enable')
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({
      secret: 'ABC234',
      code: '123456',
    })

    fetchMock.mockResolvedValueOnce(makeResponse({ success: true }))
    await disableTotp('654321')
    expect(fetchMock.mock.calls[3][0]).toBe('/api/admin/totp/disable')
    expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toEqual({ code: '654321' })
  })
})
