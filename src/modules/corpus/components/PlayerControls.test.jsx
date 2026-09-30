// @vitest-environment jsdom
// PlayerControls 组件测试：播放/暂停、上一句/下一句/全屏、设置开关（隐藏视频/音标/
// 颜色标记/单句暂停）、倍速菜单（门户 + 选项 + 外点关闭）、单句间隔菜单、
// 单句循环菜单的取值回调与激活态文案。
// 菜单面板经 createPortal 渲染到 document.body，用 body 级查询断言。
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, fireEvent } from '@testing-library/react'

vi.mock('../context/CorpusPlayerContext.jsx', () => ({
  useCorpusContext: vi.fn(),
}))

import { useCorpusContext } from '../context/CorpusPlayerContext.jsx'
import PlayerControls from './PlayerControls.jsx'

function makeCtx(overrides = {}) {
  return {
    player: {
      isPlaying: false,
      rate: 1,
      loopCount: 0,
      pauseAfterCue: false,
      intervalGap: 0,
      toggle: vi.fn(),
      setRate: vi.fn(),
      setLoopCount: vi.fn(),
      togglePauseAfterCue: vi.fn(),
      setIntervalGap: vi.fn(),
      requestFullscreen: vi.fn(),
      prevCue: vi.fn(),
      nextCue: vi.fn(),
    },
    settings: { hideVideo: false, showPhonetic: false, posHighlight: false },
    toggleSetting: vi.fn(),
    ...overrides,
  }
}

function renderControls(ctx) {
  useCorpusContext.mockImplementation(() => ctx)
  return render(<PlayerControls />)
}

// 按钮定位：title / aria-label / 文本三路匹配
const findBtn = (root, key) =>
  [...root.querySelectorAll('button')].find(
    (b) =>
      b.getAttribute('title') === key ||
      b.getAttribute('aria-label') === key ||
      b.textContent === key
  )
const bodyBtn = (text) => findBtn(document.body, text)

beforeEach(() => {
  useCorpusContext.mockReset()
})

describe('PlayerControls 基础按钮', () => {
  it('播放/暂停主按钮调用 toggle，title 随 isPlaying 切换', () => {
    const ctx = makeCtx()
    const { container, rerender } = renderControls(ctx)
    const btn = findBtn(container, '播放')
    expect(btn).toBeTruthy()
    fireEvent.click(btn)
    expect(ctx.player.toggle).toHaveBeenCalledTimes(1)

    ctx.player.isPlaying = true
    rerender(<PlayerControls />)
    expect(findBtn(container, '暂停')).toBeTruthy()
    expect(findBtn(container, '播放')).toBeUndefined()
  })

  it('上一句 / 下一句 / 全屏按钮分别调用 prevCue / nextCue / requestFullscreen', () => {
    const ctx = makeCtx()
    const { container } = renderControls(ctx)
    fireEvent.click(findBtn(container, '上一句'))
    fireEvent.click(findBtn(container, '下一句'))
    fireEvent.click(findBtn(container, '全屏'))
    expect(ctx.player.prevCue).toHaveBeenCalledTimes(1)
    expect(ctx.player.nextCue).toHaveBeenCalledTimes(1)
    expect(ctx.player.requestFullscreen).toHaveBeenCalledTimes(1)
  })

  it('设置开关：隐藏视频 / 音标 / 颜色标记调用 toggleSetting，aria-pressed 随状态', () => {
    const ctx = makeCtx()
    const { container } = renderControls(ctx)

    const hideVideo = findBtn(container, '隐藏视频')
    expect(hideVideo.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(hideVideo)

    fireEvent.click(findBtn(container, '显示音标'))
    fireEvent.click(findBtn(container, '颜色标记'))
    expect(ctx.toggleSetting).toHaveBeenNthCalledWith(1, 'hideVideo')
    expect(ctx.toggleSetting).toHaveBeenNthCalledWith(2, 'showPhonetic')
    expect(ctx.toggleSetting).toHaveBeenNthCalledWith(3, 'posHighlight')

    ctx.settings = { hideVideo: true, showPhonetic: true, posHighlight: true }
    const { container: onContainer } = renderControls(ctx)
    expect(findBtn(onContainer, '显示视频').getAttribute('aria-pressed')).toBe('true')
  })

  it('单句暂停：点击调用 togglePauseAfterCue，激活态 aria-pressed=true', () => {
    const ctx = makeCtx()
    const { container } = renderControls(ctx)
    const btn = findBtn(container, '单句暂停')
    expect(btn.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(btn)
    expect(ctx.player.togglePauseAfterCue).toHaveBeenCalledTimes(1)

    const on = makeCtx({
      player: { ...makeCtx().player, pauseAfterCue: true },
    })
    const { container: onContainer } = renderControls(on)
    expect(findBtn(onContainer, '单句暂停').getAttribute('aria-pressed')).toBe('true')
  })
})

describe('倍速菜单 RateMenu', () => {
  it('打开显示全部倍速选项，当前倍率高亮，选择后回调并关闭', () => {
    const ctx = makeCtx()
    const { container } = renderControls(ctx)
    expect(document.body.textContent).not.toContain('播放倍速')

    fireEvent.click(findBtn(container, '播放速度'))
    expect(document.body.textContent).toContain('播放倍速')
    expect(bodyBtn('0.3x')).toBeTruthy()
    expect(bodyBtn('2x')).toBeTruthy()
    // 当前 rate=1 的选项带激活样式
    expect(bodyBtn('1x').className).toContain('bg-primary')

    fireEvent.click(bodyBtn('1.5x'))
    expect(ctx.player.setRate).toHaveBeenCalledWith(1.5)
    expect(document.body.textContent).not.toContain('播放倍速')
  })

  it('点击菜单外部关闭且不触发回调', () => {
    const ctx = makeCtx()
    const { container } = renderControls(ctx)
    fireEvent.click(findBtn(container, '播放速度'))
    expect(document.body.textContent).toContain('播放倍速')

    fireEvent.mouseDown(document.body)
    expect(document.body.textContent).not.toContain('播放倍速')
    expect(ctx.player.setRate).not.toHaveBeenCalled()
  })
})

describe('单句间隔菜单 IntervalMenu', () => {
  it('关闭态 label 为"间隔"；选择 3s 回调 setIntervalGap(3) 并关闭，激活态 label 变 3s', () => {
    const ctx = makeCtx()
    const { container } = renderControls(ctx)
    expect(findBtn(container, '间隔')).toBeTruthy()

    fireEvent.click(findBtn(container, '单句间隔'))
    expect(document.body.textContent).toContain('单句间隔')
    expect(bodyBtn('关闭')).toBeTruthy() // 0 间隔显示为"关闭"
    fireEvent.click(bodyBtn('3s'))
    expect(ctx.player.setIntervalGap).toHaveBeenCalledWith(3)
    expect(document.body.textContent).not.toContain('单句间隔')

    // 激活态：按钮副标签显示当前间隔
    const on = makeCtx({ player: { ...makeCtx().player, intervalGap: 3 } })
    const { container: onContainer } = renderControls(on)
    expect(findBtn(onContainer, '3s')).toBeTruthy()
  })
})

describe('单句循环菜单 LoopCountMenu', () => {
  it('关闭态 label 为"单句循环"；选无限回调 setLoopCount(-1) label 变 ∞；选 3 变 ×3', () => {
    const ctx = makeCtx()
    const { container } = renderControls(ctx)
    expect(findBtn(container, '单句循环')).toBeTruthy()

    fireEvent.click(findBtn(container, '单句循环'))
    expect(document.body.textContent).toContain('设置单句循环次数')
    fireEvent.click(bodyBtn('无限'))
    expect(ctx.player.setLoopCount).toHaveBeenCalledWith(-1)
    expect(document.body.textContent).not.toContain('设置单句循环次数')

    const infinite = makeCtx({ player: { ...makeCtx().player, loopCount: -1 } })
    const { container: infContainer } = renderControls(infinite)
    expect(findBtn(infContainer, '∞')).toBeTruthy()

    const three = makeCtx({ player: { ...makeCtx().player, loopCount: 3 } })
    const { container: threeContainer } = renderControls(three)
    expect(findBtn(threeContainer, '×3')).toBeTruthy()
  })
})
