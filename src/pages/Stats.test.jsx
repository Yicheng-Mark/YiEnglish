// @vitest-environment jsdom
// Stats 学习数据页测试：四张统计卡按三路秒数（打字/阅读/语料）汇总、StreakCard 的
// 连续天数与今日目标进度、最近 7 天柱状图分钟标签与周合计、空数据不崩溃。
// useReadingStore/useProfileStore 注入 fixture（calculateStreak 与 StreakCard 保持真实，
// 验证页面接线与真实 streak 计算）；时钟用 vi.setSystemTime 钉死防跨天窗口。
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const state = vi.hoisted(() => ({ reading: {}, typing: {}, listening: {} }))

vi.mock('../modules/reading/hooks/useReadingStore', () => {
  const sum = (m) => Object.values(m).reduce((s, n) => s + (n || 0), 0)
  return {
    useReadingStore: () => ({
      dailyReadingSeconds: state.reading,
      dailyTypingSeconds: state.typing,
      dailyListeningSeconds: state.listening,
      getDailySeconds: (k) => state.reading[k] || 0,
      getDailyTypingSeconds: (k) => state.typing[k] || 0,
      getDailyListeningSeconds: (k) => state.listening[k] || 0,
      getTotalReadingSeconds: () => sum(state.reading),
      getTotalTypingSeconds: () => sum(state.typing),
      getTotalListeningSeconds: () => sum(state.listening),
    }),
  }
})
vi.mock('../hooks/useProfileStore', () => ({
  useProfileStore: () => ({ dailyGoalMinutes: 30 }),
}))
vi.mock('../components/StudyCalendar', () => ({
  default: () => <div data-testid="study-calendar" />,
}))

import Stats from './Stats'

// 钉死时钟：2026-09-28（周一）12:00，避免跨天窗口
const PINNED = new Date(2026, 8, 28, 12, 0, 0)

function dayKey(offset = 0) {
  const d = new Date() // fake timers 下即 PINNED
  d.setDate(d.getDate() - offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/stats']}>
      <Routes>
        <Route path="/stats" element={<Stats />} />
      </Routes>
    </MemoryRouter>
  )
}

beforeEach(() => {
  state.reading = {}
  state.typing = {}
  state.listening = {}
  vi.useFakeTimers()
  vi.setSystemTime(PINNED)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Stats · 统计卡汇总', () => {
  it('四张卡按三路秒数取整汇总：单词/阅读/语料/累计', () => {
    state.typing = { [dayKey(0)]: 600, [dayKey(1)]: 600 } // 1200s → 20m
    state.reading = { [dayKey(2)]: 1200 } // 20m
    state.listening = { [dayKey(0)]: 900 } // 15m
    renderPage()

    // 卡片 label 与数值分开渲染，数值是独立文本节点
    expect(screen.getByText('累计学习')).toBeTruthy()
    expect(screen.getByText('单词')).toBeTruthy()
    expect(screen.getByText('阅读')).toBeTruthy()
    expect(screen.getByText('语料')).toBeTruthy()
    expect(screen.getAllByText('55').length).toBe(2) // 累计卡 20+20+15，与周合计同值各一处
    expect(screen.getByText('15')).toBeTruthy() // 语料卡
    // 单词卡与阅读卡同为 20
    expect(screen.getAllByText('20').length).toBe(2)
  })
})

describe('Stats · Streak 打卡卡', () => {
  it('连续 3 天（今天/昨天/前天）+ 历史 4 连 → 显示 current 与最长记录', () => {
    state.typing = {
      [dayKey(0)]: 600,
      [dayKey(1)]: 600,
      [dayKey(2)]: 60,
      // 7-10 天前连续 4 天 → longest 4
      [dayKey(7)]: 60,
      [dayKey(8)]: 60,
      [dayKey(9)]: 60,
      [dayKey(10)]: 60,
    }
    state.listening = { [dayKey(0)]: 900 }
    renderPage()

    expect(screen.getByText('3')).toBeTruthy() // 天连续数字
    expect(screen.getByText('天连续')).toBeTruthy()
    expect(screen.getByText('最长 4 天')).toBeTruthy()
    // 今日目标：1500s / 1800s = 83%，25/30 分钟
    expect(screen.getByText('83%（25/30 分钟）')).toBeTruthy()
  })
})

describe('Stats · 最近 7 天节奏图', () => {
  it('只有学习过的天显示分钟标签，周合计为 7 天窗口内总和', () => {
    state.typing = { [dayKey(0)]: 600, [dayKey(1)]: 600 }
    state.reading = { [dayKey(2)]: 1200 }
    state.listening = { [dayKey(0)]: 900 }
    renderPage()

    // 今天 600+900=1500s→25m、昨天 600→10m、前天 1200→20m
    expect(screen.getByText('25m')).toBeTruthy()
    expect(screen.getByText('10m')).toBeTruthy()
    expect(screen.getByText('20m')).toBeTruthy()
    expect(screen.queryByText('0m')).toBeNull()
    // 周合计 25+10+20=55（与累计卡同值，两处出现）
    expect(screen.getAllByText('55').length).toBe(2)
  })
})

describe('Stats · 空数据', () => {
  it('全零数据不崩溃：四卡与周合计均为 0，无分钟标签', () => {
    renderPage()

    expect(screen.getByText('学习数据')).toBeTruthy()
    expect(screen.queryByText('0m')).toBeNull()
    // 4 张卡数值 + streak 数字 + 周合计 = 6 处 0
    expect(screen.getAllByText('0').length).toBe(6)
  })
})
