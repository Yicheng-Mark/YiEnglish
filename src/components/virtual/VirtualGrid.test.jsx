// @vitest-environment jsdom
// VirtualGrid 窗口虚拟化原语测试（@tanstack/react-virtual useWindowVirtualizer 真实接线）。
// 视口用 jsdom 默认 1024x768（→ 3 列）；jsdom 无布局，行高（带 data-index 的行）打桩为
// estimateRowSize，offsetTop 打桩 40 → scrollMargin；documentElement.scrollHeight 打桩
// 撑开 scrollToIndex 的钳制上界；window.scrollTo 打桩（挂载即会被虚拟器调用一次）。
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act } from '@testing-library/react'
import { VirtualGrid } from './VirtualGrid'

const ROW_H = 200
const MARGIN = 40

const DESC_HEIGHT = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')
const DESC_TOP = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop')

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get() {
      return this.hasAttribute && this.hasAttribute('data-index') ? ROW_H : 600
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
    configurable: true,
    get: () => MARGIN,
  })
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    value: 100000,
    configurable: true,
  })
  // useWindowVirtualizer 挂载即经 windowScroll 调 window.scrollTo（jsdom 未实现会打噪音）
  window.scrollTo = vi.fn()
})

afterEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', DESC_HEIGHT)
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', DESC_TOP)
  delete document.documentElement.scrollHeight
  delete window.scrollTo // 还原原型上的 jsdom 默认实现
  delete window.innerWidth // 还原原型 getter（若有测试覆写过）
})

const ITEMS = Array.from({ length: 90 }, (_, i) => `item-${i}`)
const renderItem = (item) => <div>{item}</div>

function renderGrid(props = {}) {
  const ref = { current: null }
  const utils = render(
    <VirtualGrid
      ref={ref}
      items={ITEMS}
      renderItem={renderItem}
      estimateRowSize={ROW_H}
      overscan={3}
      {...props}
    />
  )
  return { ...utils, ref }
}

const rowIndices = (container) =>
  [...container.querySelectorAll('[data-index]')].map((r) => Number(r.getAttribute('data-index')))

// 改视口宽度并广播 resize（列数与 scrollMargin 都靠 resize 重算；包 act 冲刷重渲染）
function setViewportWidth(width) {
  act(() => {
    Object.defineProperty(window, 'innerWidth', { value: width, configurable: true })
    window.dispatchEvent(new Event('resize'))
  })
}

describe('窗口挂载与行内容', () => {
  it('1024px 视口 3 列：90 项分 30 行，768px 窗口只挂前几行；行内 3 项且 flatIndex 连续', () => {
    const { container } = renderGrid()
    const indices = rowIndices(container)
    expect(indices.length).toBeGreaterThan(3)
    expect(indices.length).toBeLessThan(15) // 30 行远未全挂
    expect(indices[0]).toBe(0)
    expect(container.querySelector('[data-index="29"]')).toBeNull()
    expect(container.textContent).not.toContain('item-25') // 第 8 行窗口外

    // 行内容：第 0 行恰为 item-0/1/2，第 1 行 item-3/4/5（flatIndex 跨行连续）
    const row0 = container.querySelector('[data-index="0"]')
    expect(row0.textContent).toBe('item-0item-1item-2')
    const row1 = container.querySelector('[data-index="1"]')
    expect(row1.textContent).toBe('item-3item-4item-5')
  })

  it('总高度占位 30 行×200=6000px；行偏移扣除 scrollMargin（行1 translateY(200px)）', () => {
    const { container } = renderGrid()
    const spacer = container.querySelector('[data-index]').parentElement
    expect(spacer.style.height).toBe('6000px')
    // 行 start 含 scrollMargin(40)，渲染时再扣回：行1 = 40+200-40
    expect(container.querySelector('[data-index="1"]').style.transform).toBe('translateY(200px)')
  })
})

describe('响应式列数', () => {
  it('视口收窄到 600px → 1 列：行只装 1 项，总行数 90 → 占位高度 18000px', () => {
    const { container } = renderGrid()
    setViewportWidth(600)

    const row0 = container.querySelector('[data-index="0"]')
    expect(row0.textContent).toBe('item-0')
    const row1 = container.querySelector('[data-index="1"]')
    expect(row1.textContent).toBe('item-1')
    expect(container.querySelector('[data-index]').parentElement.style.height).toBe('18000px')
  })

  it('视口 900px → 2 列：第 1 行装 item-2/item-3', () => {
    const { container } = renderGrid()
    setViewportWidth(900)

    expect(container.querySelector('[data-index="0"]').textContent).toBe('item-0item-1')
    expect(container.querySelector('[data-index="1"]').textContent).toBe('item-2item-3')
  })
})

describe('命令式句柄', () => {
  it('scrollToIndex(9) 定位第 9 项所在行（第 3 行）：窗口滚到行尾对齐视口（end 对齐）', () => {
    const { ref } = renderGrid()
    window.scrollTo.mockClear()
    // 第 3 行 start=640 end=840 ≥ 768 → align auto 取 end：840 - 768 = 72
    ref.current.scrollToIndex(9)
    expect(window.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 72 }))
  })
})
