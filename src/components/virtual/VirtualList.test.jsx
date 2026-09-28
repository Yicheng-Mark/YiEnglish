// @vitest-environment jsdom
// VirtualList 虚拟化原语测试（@tanstack/react-virtual useVirtualizer 真实接线）。
// jsdom 无布局：virtual-core 以 offsetHeight/offsetWidth 量元素——行（带 data-index）
// 打桩为 estimateSize，滚动容器打桩 600；scrollHeight 打桩撑开可滚距离；
// Element.prototype.scrollTo 在 jsdom 未实现，用 vi.fn 打桩记录虚拟器的滚动调用。
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, fireEvent } from '@testing-library/react'
import { VirtualList } from './VirtualList'

const ITEM_H = 50
const VIEW_H = 600

// 原型描述符留存，afterEach 还原 jsdom 默认（全 0）
const DESC_HEIGHT = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')
const DESC_WIDTH = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')

function installLayoutMocks() {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get() {
      return this.hasAttribute && this.hasAttribute('data-index') ? ITEM_H : VIEW_H
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get: () => 400,
  })
  // jsdom 的 Element.prototype 无 scrollTo，虚拟器经 ?.call 静默跳过——打桩成 spy 才可断言
  Element.prototype.scrollTo = vi.fn()
}

beforeEach(() => {
  installLayoutMocks()
})

afterEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', DESC_HEIGHT)
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', DESC_WIDTH)
  delete Element.prototype.scrollTo
})

const ITEMS = Array.from({ length: 200 }, (_, i) => `item-${i}`)
const renderItem = (item) => <div>{item}</div>

function renderList(props = {}) {
  const utils = render(
    <VirtualList
      items={ITEMS}
      renderItem={renderItem}
      estimateSize={ITEM_H}
      overscan={2}
      {...props}
    />
  )
  const scrollEl = utils.container.firstChild // VirtualList 根节点即滚动容器
  // 打桩可滚总高，避免 scrollToIndex 被 maxOffset(=scrollHeight-clientHeight=0) 钳到 0
  Object.defineProperty(scrollEl, 'scrollHeight', { value: 100000, configurable: true })
  return { ...utils, scrollEl }
}

const rowIndices = (container) =>
  [...container.querySelectorAll('[data-index]')].map((r) => Number(r.getAttribute('data-index')))

describe('窗口挂载与定位', () => {
  it('只挂载可视窗口内的行：600px 视口 + overscan 2 只挂前 ~15 行，远端行不在 DOM', () => {
    const { container } = renderList()
    const indices = rowIndices(container)
    expect(indices.length).toBeGreaterThan(10)
    expect(indices.length).toBeLessThan(30) // 200 行远未全挂
    expect(indices[0]).toBe(0)
    expect(indices).toEqual([...indices].sort((a, b) => a - b)) // 连续升序
    expect(container.querySelector('[data-index="199"]')).toBeNull()
    expect(container.textContent).not.toContain('item-100')
  })

  it('总高度占位容器 200×50=10000px；行按 index×50 绝对定位（translateY）', () => {
    const { container } = renderList()
    const spacer = container.querySelector('[data-index]').parentElement
    expect(spacer.style.height).toBe('10000px')
    expect(container.querySelector('[data-index="2"]').style.transform).toBe('translateY(100px)')
    expect(container.querySelector('[data-index="5"]').style.transform).toBe('translateY(250px)')
  })

  it('空列表：不渲染任何行，占位高度 0px', () => {
    const { container } = renderList({ items: [] })
    expect(container.querySelector('[data-index]')).toBeNull()
    expect(container.firstChild.firstChild.style.height).toBe('0px')
  })
})

describe('滚动与命令式句柄', () => {
  it('滚动容器 scrollTop=500 触发 scroll 事件：窗口平移，首行卸载、中部行挂载', () => {
    const { container, scrollEl } = renderList()
    scrollEl.scrollTop = 500
    fireEvent.scroll(scrollEl)

    const indices = rowIndices(container)
    expect(indices).not.toContain(0) // 首行滚出窗口卸载
    expect(indices).toContain(12) // 500/50=10 行处进入窗口
    expect(container.querySelector('[data-index="12"]').style.transform).toBe('translateY(600px)')
  })

  it('scrollToIndex(10, align start)：滚动到 item10 顶部（10×50=500）', () => {
    const ref = { current: null }
    const { container } = render(
      <VirtualList
        ref={ref}
        items={ITEMS}
        renderItem={renderItem}
        estimateSize={ITEM_H}
        overscan={2}
      />
    )
    // 打桩可滚总高，避免目标偏移被 maxOffset(=scrollHeight-clientHeight=0) 钳到 0
    Object.defineProperty(container.firstChild, 'scrollHeight', {
      value: 100000,
      configurable: true,
    })
    ref.current.scrollToIndex(10, { align: 'start' })
    expect(Element.prototype.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 500 }))
  })
})
