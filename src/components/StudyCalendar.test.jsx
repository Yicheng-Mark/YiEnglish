// @vitest-environment jsdom
// StudyCalendar 组件测试：月历网格生成（2026-12 从周二起步 → 35 格）、跨年月份导航、
// 三源学习秒数聚合为分钟、学习日着色与选中日详情面板。
// 时钟钉死在 2026-12-15（vi.setSystemTime，避免跨天窗口）；store 只 mock 组件
// 消费的三个 getDaily* 接口（真实实现见 utils/localProgress 落盘链路，与本组件无关）。
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, fireEvent, screen } from '@testing-library/react'
import StudyCalendar from './StudyCalendar'

function makeStore(map = {}) {
  return {
    getDailySeconds: vi.fn((k) => map[k]?.reading ?? 0),
    getDailyTypingSeconds: vi.fn((k) => map[k]?.typing ?? 0),
    getDailyListeningSeconds: vi.fn((k) => map[k]?.listening ?? 0),
    dailyReadingSeconds: {},
    dailyTypingSeconds: {},
    dailyListeningSeconds: {},
  }
}

function renderCalendar(store) {
  return render(<StudyCalendar store={store} />)
}

// 选中日详情面板：渲染后为根节点最后一个子 div（class 带 animate-page-fade-in）
const infoPanel = (container) => {
  const panels = container.querySelectorAll('.animate-page-fade-in')
  return panels.length > 0 ? panels[0] : null
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 15, 12, 0, 0)) // 2026-12-15 周二
})

afterEach(() => {
  vi.useRealTimers()
})

describe('月历网格', () => {
  it('2026-12 从周二起步：前置 1 天 + 31 天 + 后置 3 天 = 35 格；今天 15 号绿色高亮', () => {
    const { container } = renderCalendar(makeStore())
    expect(screen.getByText('2026年12月')).toBeTruthy()

    const cells = container.querySelectorAll('.grid.gap-y-1 > button')
    expect(cells).toHaveLength(35)

    // 非本月补位格不显示日期数字：31 个数字格
    const numbered = [...cells].filter((c) => c.textContent !== '')
    expect(numbered).toHaveLength(31)

    const todaySpan = screen.getByText('15')
    expect(todaySpan.className).toContain('text-green-600')
  })

  it('月份导航跨年：12 月下一月到 2027-01，再上一月回到 2026-12', () => {
    const { container } = renderCalendar(makeStore())
    const navButtons = container.querySelectorAll('button')
    // DOM 顺序：header 上一月 / 下一月在前，其后是 35 个日期格
    const prev = navButtons[0]
    const next = navButtons[1]

    fireEvent.click(next)
    expect(screen.getByText('2027年1月')).toBeTruthy()

    fireEvent.click(prev)
    expect(screen.getByText('2026年12月')).toBeTruthy()

    // 上月导航到 2026-11
    fireEvent.click(prev)
    expect(screen.getByText('2026年11月')).toBeTruthy()
  })
})

describe('学习分钟数聚合与选中详情', () => {
  it('三源秒数求和取整为分钟：1800s → 30 分钟，学习日有热力着色', () => {
    const store = makeStore({ '2026-12-15': { typing: 1800 } })
    const { container } = renderCalendar(store)
    expect(store.getDailyTypingSeconds).toHaveBeenCalledWith('2026-12-15')

    const day15 = screen.getByText('15').closest('button')
    expect(day15.style.backgroundColor).toBeTruthy() // 热力内联色
    const day14 = screen.getByText('14').closest('button')
    expect(day14.style.backgroundColor).toBe('')

    fireEvent.click(day15)
    const info = infoPanel(container)
    expect(info).toBeTruthy()
    expect(info.textContent).toContain('12月15日')
    expect(info.textContent).toContain('30')
    expect(info.textContent).toContain('分钟学习')
  })

  it('阅读+打字+听力 180s 合计 → 3 分钟（各源都计入）', () => {
    const store = makeStore({
      '2026-12-16': { reading: 90, typing: 60, listening: 30 },
    })
    const { container } = renderCalendar(store)
    fireEvent.click(screen.getByText('16'))
    const info = infoPanel(container)
    expect(info.textContent).toContain('3')
    expect(info.textContent).toContain('分钟学习')
  })

  it('未学习的日子点击显示「未学习」', () => {
    const { container } = renderCalendar(makeStore())
    fireEvent.click(screen.getByText('14'))
    expect(infoPanel(container).textContent).toContain('未学习')
  })

  it('再点同一天取消选中，详情面板消失', () => {
    const { container } = renderCalendar(makeStore())
    const day15 = screen.getByText('15').closest('button')
    fireEvent.click(day15)
    expect(infoPanel(container)).toBeTruthy()

    fireEvent.click(day15)
    expect(infoPanel(container)).toBeNull()
  })
})
