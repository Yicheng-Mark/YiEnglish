// @vitest-environment jsdom
// 首页复习计划卡片测试（源码是首页入口卡，非翻面卡）：待复习角标、
// 三档汇总文案（有待复习/今日已完成/尚未开始）、点击回调。
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ReviewCard from './ReviewCard'

describe('ReviewCard · 复习计划入口卡', () => {
  it('有待复习：显示角标数与「N 个单词待复习（共 M 个）」', () => {
    render(<ReviewCard dueCount={5} totalCount={12} onClick={() => {}} />)

    expect(screen.getByText('复习计划')).toBeTruthy()
    expect(screen.getByText('SM-2 智能复习')).toBeTruthy()
    expect(screen.getByText('5')).toBeTruthy() // 角标
    expect(screen.getByText('5 个单词待复习（共 12 个）')).toBeTruthy()
  })

  it('无待复习但有总量：显示「今日复习已完成 ✓」，无角标', () => {
    render(<ReviewCard dueCount={0} totalCount={8} onClick={() => {}} />)

    expect(screen.getByText('今日复习已完成 ✓')).toBeTruthy()
    expect(screen.queryByText('0')).toBeNull() // 0 不渲染角标
  })

  it('空计划：显示「开始练习后会自动加入复习」', () => {
    render(<ReviewCard dueCount={0} totalCount={0} onClick={() => {}} />)
    expect(screen.getByText('开始练习后会自动加入复习')).toBeTruthy()
  })

  it('点击卡片 → 触发 onClick', () => {
    const onClick = vi.fn()
    render(<ReviewCard dueCount={1} totalCount={1} onClick={onClick} />)

    fireEvent.click(screen.getByText('复习计划'))
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
