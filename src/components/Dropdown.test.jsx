// @vitest-environment jsdom
// 通用下拉组件测试：开合、value='全部' 时显示 label、formatOption 文案格式化、
// 选项点击回调并收起、当前值高亮、外部 mousedown 关闭。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Dropdown from './Dropdown'

const OPTIONS = ['全部', 2024, 2025]

function renderDropdown(props = {}) {
  const p = {
    label: '全部年份',
    value: '全部',
    options: OPTIONS,
    onChange: vi.fn(),
    ...props,
  }
  return { ...render(<Dropdown {...p} />), props: p }
}

function menuItems() {
  return [...document.querySelectorAll('.dropdown-item')]
}

// 展开后菜单项「全部」也显示 label 文案，与触发按钮重名——按「不在 .dropdown-menu 内」取触发钮
function trigger(labelRe) {
  return screen.getAllByRole('button', { name: labelRe }).find((b) => !b.closest('.dropdown-menu'))
}

function menuItemByText(text) {
  return menuItems().find((el) => el.textContent === String(text))
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Dropdown · 开合与展示', () => {
  it('默认收起；触发按钮在 value="全部" 时显示 label', () => {
    renderDropdown()

    expect(screen.getByRole('button', { name: /全部年份/ })).toBeTruthy()
    expect(document.querySelector('.dropdown-menu')).toBeNull()
  })

  it('点按钮展开菜单；再次点击收起', () => {
    renderDropdown()

    fireEvent.click(trigger(/全部年份/))
    expect(menuItems()).toHaveLength(3)

    fireEvent.click(trigger(/全部年份/))
    expect(menuItems()).toHaveLength(0)
  })

  it('非「全部」value 显示原值；formatOption 提供时用它格式化', () => {
    renderDropdown({ value: 2025, formatOption: (v) => `${v} 年` })
    expect(screen.getByRole('button', { name: /2025 年/ })).toBeTruthy()

    // 菜单内选项文案同样走 formatOption，「全部」仍显示 label
    fireEvent.click(screen.getByRole('button', { name: /2025 年/ }))
    expect(screen.getByText('2024 年')).toBeTruthy()
    expect(screen.getByText('全部年份')).toBeTruthy()
  })
})

describe('Dropdown · 选项选择', () => {
  it('点选项 → onChange(该值) 且菜单收起', () => {
    const { props } = renderDropdown()
    fireEvent.click(screen.getByRole('button', { name: /全部年份/ }))

    fireEvent.click(screen.getByText('2025'))

    expect(props.onChange).toHaveBeenCalledWith(2025)
    expect(menuItems()).toHaveLength(0)
  })

  it('当前值对应选项高亮（dropdown-item-active）', () => {
    renderDropdown({ value: 2024 })
    fireEvent.click(trigger(/2024/))

    expect(menuItemByText('2024').className).toContain('dropdown-item-active')
    expect(menuItemByText('2025').className).toContain('dropdown-item-inactive')
  })
})

describe('Dropdown · 外部点击关闭', () => {
  it('菜单展开后，组件外 mousedown → 收起', () => {
    renderDropdown()
    fireEvent.click(screen.getByRole('button'))
    expect(menuItems()).toHaveLength(3)

    fireEvent.mouseDown(document.body)
    expect(menuItems()).toHaveLength(0)
  })
})
