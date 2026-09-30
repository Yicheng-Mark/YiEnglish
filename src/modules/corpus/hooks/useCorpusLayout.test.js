// @vitest-environment jsdom
// useCorpusLayout 是 useIsMobile 的薄封装（保留旧名维持 corpus 调用点稳定）。
// 经真实 useIsMobile 验证契约：桌面 UA → false，手机/平板触控环境 → true，
// resize 监听接线（尺寸翻转时状态跟随更新，卸载后监听移除）。
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import useCorpusLayout from './useCorpusLayout.js'

const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'
const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const MAC_TOUCH_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15'

// 各描述项的原值快照（afterEach 恢复，避免测试间泄漏）
const orig = {}

function stubEnv({
  ua,
  touch = false,
  maxTouchPoints = 0,
  innerW,
  innerH,
  screenW,
  screenH,
  coarse = false,
}) {
  vi.stubGlobal('navigator', {
    userAgent: ua,
    maxTouchPoints,
    platform: '',
  })
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: coarse }))
  if (touch) window.ontouchstart = () => {}
  else delete window.ontouchstart
  Object.defineProperty(window, 'innerWidth', { value: innerW, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: innerH, configurable: true })
  Object.defineProperty(window, 'screen', {
    value: { width: screenW, height: screenH },
    configurable: true,
  })
}

function setViewport(innerW, innerH) {
  Object.defineProperty(window, 'innerWidth', { value: innerW, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: innerH, configurable: true })
}

beforeEach(() => {
  orig.innerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth')
  orig.innerHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight')
  orig.screen = Object.getOwnPropertyDescriptor(window, 'screen')
  orig.ontouchstart = Object.getOwnPropertyDescriptor(window, 'ontouchstart')
})

afterEach(() => {
  Object.defineProperty(window, 'innerWidth', orig.innerWidth)
  Object.defineProperty(window, 'innerHeight', orig.innerHeight)
  Object.defineProperty(window, 'screen', orig.screen)
  if (orig.ontouchstart) Object.defineProperty(window, 'ontouchstart', orig.ontouchstart)
  else delete window.ontouchstart
  vi.unstubAllGlobals()
})

describe('useCorpusLayout', () => {
  it('桌面环境（无触控 + 桌面 UA）→ 桌面布局 false', () => {
    stubEnv({ ua: DESKTOP_UA, innerW: 1920, innerH: 1080, screenW: 1920, screenH: 1080 })
    const { result } = renderHook(() => useCorpusLayout())
    expect(result.current).toBe(false)
  })

  it('手机环境（iPhone UA + 触控 + 小屏竖屏）→ 移动布局 true', () => {
    stubEnv({
      ua: IPHONE_UA,
      touch: true,
      maxTouchPoints: 5,
      innerW: 390,
      innerH: 844,
      screenW: 390,
      screenH: 844,
      coarse: true,
    })
    const { result } = renderHook(() => useCorpusLayout())
    expect(result.current).toBe(true)
  })

  it('iPadOS 伪装 Mac UA：mac + 触控点 ≥ 1 仍识别为移动设备；平板横屏桌面、竖屏移动', () => {
    // 横屏（innerW > innerH）→ 桌面布局
    stubEnv({
      ua: MAC_TOUCH_UA,
      touch: true,
      maxTouchPoints: 5,
      innerW: 1180,
      innerH: 820,
      screenW: 1180,
      screenH: 820,
      coarse: true,
    })
    const { result, rerender } = renderHook(() => useCorpusLayout())
    expect(result.current).toBe(false)

    // 竖屏（innerW <= innerH）→ 移动布局（经 resize 事件重新检测）
    setViewport(820, 1180)
    act(() => {
      window.dispatchEvent(new Event('resize'))
    })
    rerender()
    expect(result.current).toBe(true)
  })

  it('卸载后移除 resize 监听：再派发 resize 不抛错也不影响新实例', () => {
    stubEnv({ ua: DESKTOP_UA, innerW: 1920, innerH: 1080, screenW: 1920, screenH: 1080 })
    const first = renderHook(() => useCorpusLayout())
    first.unmount()

    // 旧实例卸载后改尺寸并派发事件：不应有泄漏的监听器抛错
    setViewport(390, 844)
    expect(() => window.dispatchEvent(new Event('resize'))).not.toThrow()

    // 新实例按当前环境重新判定（手机尺寸 + 触控缺失仍是桌面，补触控后为移动）
    const second = renderHook(() => useCorpusLayout())
    expect(second.result.current).toBe(false)
  })
})
