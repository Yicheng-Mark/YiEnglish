// @vitest-environment jsdom
// 登录设备管理页测试：锚定设备上限文案回归——修复前副标题写死「2 台」、
// 上限提示按 2 写死；修复后两者都跟随 /api/auth/devices 响应的 maxDevices
// （null=未知走中性文案，0=不限，>0=精确数）。
// lib/api 的 apiFetch 真实返回是 fetch Response（不做 json 解包，调用方
// res.json() + res.ok 自行处理，见 lib/api.js），mock 按此契约给 Response 形状。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const api = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('../lib/api', () => api)

const toast = vi.hoisted(() => vi.fn())
vi.mock('sonner', () => ({ toast }))

vi.mock('../utils/getDeviceId', () => ({ getDeviceId: () => 'test-device' }))

import Devices from './Devices'

// apiFetch 契约：返回 Response 形状（ok/status + json()），不返回已解包数据
function jsonResponse(body, { ok = true, status = 200 } = {}) {
  return { ok, status, json: () => Promise.resolve(body) }
}

function makeDevice(overrides = {}) {
  return {
    id: 1,
    name: 'Windows 浏览器',
    isCurrent: true,
    lastActiveAt: '2026-09-30T10:00:00Z',
    ip: '1.2.3.4',
    ...overrides,
  }
}

function renderDevices({ maxDevices, devices }) {
  api.apiFetch.mockResolvedValue(jsonResponse({ devices, maxDevices }))
  return render(
    <MemoryRouter>
      <Devices />
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Devices · 设备上限文案跟随接口 maxDevices（回归：写死「2 台」）', () => {
  it('maxDevices=3 且 2 台设备：副标题显示精确上限 3 台，不出现「已达设备上限」', async () => {
    renderDevices({
      maxDevices: 3,
      devices: [makeDevice(), makeDevice({ id: 2, name: 'iPhone 15', isCurrent: false })],
    })

    expect(await screen.findByText('Windows 浏览器')).toBeTruthy()
    expect(screen.getByText(/最多同时登录 3 台设备/)).toBeTruthy()
    expect(screen.queryByText(/已达设备上限/)).toBeNull()
    // 查询串带上当前设备标识（getDeviceId mock 的回显）
    expect(api.apiFetch).toHaveBeenCalledWith('/api/auth/devices?deviceId=test-device')
  })

  it('maxDevices=0（不限）且 3 台设备：文案为未限制，不出现「已达设备上限」', async () => {
    renderDevices({
      maxDevices: 0,
      devices: [
        makeDevice(),
        makeDevice({ id: 2, name: 'iPhone 15', isCurrent: false }),
        makeDevice({ id: 3, name: 'MacBook Safari', isCurrent: false }),
      ],
    })

    expect(await screen.findByText('MacBook Safari')).toBeTruthy()
    expect(screen.getByText('当前账号未限制登录设备数量。')).toBeTruthy()
    expect(screen.queryByText(/已达设备上限/)).toBeNull()
  })

  it('maxDevices=2 且 2 台设备：达到上限，显示「已达设备上限」提示', async () => {
    renderDevices({
      maxDevices: 2,
      devices: [makeDevice(), makeDevice({ id: 2, name: 'iPhone 15', isCurrent: false })],
    })

    expect(await screen.findByText('Windows 浏览器')).toBeTruthy()
    expect(screen.getByText(/最多同时登录 2 台设备/)).toBeTruthy()
    expect(screen.getByText(/已达设备上限/)).toBeTruthy()
  })

  it('maxDevices 缺失（null）：走中性文案兜底，不出现具体台数', async () => {
    renderDevices({
      maxDevices: null,
      devices: [makeDevice()],
    })

    expect(await screen.findByText('Windows 浏览器')).toBeTruthy()
    expect(screen.getByText('如需在新设备登录，可先退出现有设备释放名额。')).toBeTruthy()
    expect(screen.queryByText(/最多同时登录/)).toBeNull()
  })
})
