// @vitest-environment jsdom
// StatsPanel 组件测试：五项统计渲染、时间 mm:ss 补零格式化、正确率百分比取整、
// 键盘弹起（keyboardHeight>0）时的紧凑布局切换。
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import StatsPanel from './StatsPanel'

const STATS = {
  time: 65,
  inputCount: 210,
  wpm: 42,
  correctCount: 198,
  accuracy: 0.956,
}

const LABELS = ['时间', '输入数', 'WPM', '正确数', '正确率']

function renderPanel(stats = STATS, keyboardHeight = 0) {
  return render(<StatsPanel stats={stats} keyboardHeight={keyboardHeight} />)
}

describe('统计项渲染', () => {
  it('默认布局渲染五项统计与格式化值：01:05 / 210 / 42 / 198 / 96%', () => {
    const { container } = renderPanel()
    for (const label of LABELS) {
      expect(screen.getByText(label)).toBeTruthy()
    }
    expect(screen.getByText('01:05')).toBeTruthy()
    expect(screen.getByText('210')).toBeTruthy()
    expect(screen.getByText('42')).toBeTruthy()
    expect(screen.getByText('198')).toBeTruthy()
    expect(screen.getByText('96%')).toBeTruthy()

    // 默认（键盘未弹起）不走紧凑样式
    expect(container.firstChild.className).not.toContain('stats-compact')
  })

  it('时间补零：5s → 00:05，600s → 10:00', () => {
    const { rerender } = renderPanel({ ...STATS, time: 5 })
    expect(screen.getByText('00:05')).toBeTruthy()

    rerender(<StatsPanel stats={{ ...STATS, time: 600 }} keyboardHeight={0} />)
    expect(screen.getByText('10:00')).toBeTruthy()
  })

  it('正确率四舍五入取整：0.5 → 50%，1 → 100%', () => {
    const { rerender } = renderPanel({ ...STATS, accuracy: 0.5 })
    expect(screen.getByText('50%')).toBeTruthy()

    rerender(<StatsPanel stats={{ ...STATS, accuracy: 1 }} keyboardHeight={0} />)
    expect(screen.getByText('100%')).toBeTruthy()
  })
})

describe('紧凑模式', () => {
  it('keyboardHeight>0 切紧凑布局（stats-compact），五项统计仍全部渲染', () => {
    const { container } = renderPanel(STATS, 300)
    expect(container.firstChild.className).toContain('stats-compact')
    for (const label of LABELS) {
      expect(screen.getByText(label)).toBeTruthy()
    }
    expect(screen.getByText('01:05')).toBeTruthy()
    expect(screen.getByText('96%')).toBeTruthy()
  })
})
