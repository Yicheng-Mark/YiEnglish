// @vitest-environment jsdom
// getDeviceId 测试：正常持久化 + localStorage 不可用时会话内稳定。
// 回归：隐私模式（localStorage 抛异常）下曾每次调用生成新随机 id，
// 同一次访问会被服务端当成多台设备。
import { describe, it, expect, beforeEach, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
})

describe('getDeviceId', () => {
  it('正常流程：首次生成并持久化，后续读取同一值', async () => {
    const { getDeviceId } = await import('./getDeviceId.js')
    const first = getDeviceId()
    expect(first).toBeTruthy()
    expect(localStorage.getItem('lf_device_id')).toBe(first)
    expect(getDeviceId()).toBe(first)
  })

  it('localStorage 不可用：会话内多次调用返回同一回退值（回归）', async () => {
    const { getDeviceId } = await import('./getDeviceId.js')
    const getter = Object.getOwnPropertyDescriptor(window, 'localStorage')
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('SecurityError')
      },
      configurable: true,
    })

    try {
      const a = getDeviceId()
      const b = getDeviceId()
      const c = getDeviceId()
      expect(a).toBe(b)
      expect(b).toBe(c)
      expect(a).toMatch(/^d_/)
    } finally {
      if (getter) Object.defineProperty(window, 'localStorage', getter)
    }
  })

  it('存量合法 id 直接复用，不覆盖重写', async () => {
    localStorage.setItem('lf_device_id', 'existing-id-42')
    const { getDeviceId } = await import('./getDeviceId.js')
    expect(getDeviceId()).toBe('existing-id-42')
    expect(localStorage.getItem('lf_device_id')).toBe('existing-id-42')
  })

  it('存量为空串（falsy 脏值）时重新生成并落盘', async () => {
    localStorage.setItem('lf_device_id', '')
    const { getDeviceId } = await import('./getDeviceId.js')
    const id = getDeviceId()
    expect(id).toBeTruthy()
    expect(localStorage.getItem('lf_device_id')).toBe(id)
  })

  it('setItem 抛异常（配额满）时仍返回本次生成的 id，不向外抛错', async () => {
    const orig = localStorage.setItem.bind(localStorage)
    localStorage.setItem = vi.fn(() => {
      throw new Error('QuotaExceededError')
    })
    try {
      const { getDeviceId } = await import('./getDeviceId.js')
      const id = getDeviceId()
      expect(id).toBeTruthy()
      // getItem 正常，但写入失败：本次会话仍拿到稳定 id
      expect(getDeviceId()).toBe(id)
    } finally {
      localStorage.setItem = orig
    }
  })

  it('两个独立会话（重载模块）各生成不同 id', async () => {
    const { getDeviceId } = await import('./getDeviceId.js')
    const a = getDeviceId()
    vi.resetModules()
    localStorage.clear()
    const { getDeviceId: getAgain } = await import('./getDeviceId.js')
    const b = getAgain()
    expect(b).toBeTruthy()
    expect(b).not.toBe(a)
  })
})
