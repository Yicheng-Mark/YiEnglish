// @vitest-environment jsdom
// 时态页测试（grammarData 真实静态导入）：列表视图（概述统计/时态矩阵表头/
// 全部时态条目含时间框架徽标与句型公式）、时态条目导航、详情视图
// （时态名/句型结构三段）、无效 id 兜底。
import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import Tenses from './Tenses'
import { tenses } from '../data/grammarData.jsx'

function renderAt(path = '/reading/grammar/tenses') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/reading/grammar/tenses" element={<Tenses />} />
        <Route path="/reading/grammar/tenses/:id" element={<Tenses />} />
        <Route path="/reading/grammar" element={<div>grammar-home-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

const SIMPLE_PRESENT = tenses.tenses.find((t) => t.id === 'simplePresent')

describe('Tenses · 列表视图', () => {
  it('概述区：定义 + 三个统计（基本时态/时间维度/体维度）', () => {
    renderAt()

    expect(screen.getByRole('heading', { name: '时态概述' })).toBeTruthy()
    expect(screen.getByText(tenses.overview.definition)).toBeTruthy()
    expect(screen.getByText(`${tenses.overview.totalTenses}`)).toBeTruthy()
    expect(screen.getByText('基本时态')).toBeTruthy()
    expect(screen.getByText('时间维度')).toBeTruthy()
    expect(screen.getByText('体维度')).toBeTruthy()
  })

  it('时态矩阵：表头 Present/Past/Future 与「体 \\ 时间」标签', () => {
    renderAt()

    const table = screen.getByRole('table')
    expect(table.textContent).toContain('体 \\ 时间')
    for (const label of ['Present', 'Past', 'Future']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeTruthy()
    }
    // 矩阵行标签：一般/进行/完成/完成进行
    for (const zh of ['一般', '进行', '完成', '完成进行']) {
      expect(table.textContent).toContain(zh)
    }
  })

  it('全部时态列表：12 个时态条目，含名称、时间框架徽标与肯定句公式', () => {
    renderAt()

    const items = screen
      .getAllByRole('button')
      .filter((b) => tenses.tenses.some((t) => b.textContent.includes(t.name)))
    expect(items).toHaveLength(tenses.tenses.length)

    for (const tense of tenses.tenses) {
      expect(screen.getByText(tense.name)).toBeTruthy()
      expect(screen.getByText(tense.structure.affirmative.formula)).toBeTruthy()
    }
    // 一般现在时条目带「现在」徽标
    const present = items.find((b) => b.textContent.includes('一般现在时'))
    expect(present.textContent).toContain('现在')
  })

  it('点时态条目（一般现在时）→ 进入详情视图（同路由 :id 段）', () => {
    renderAt()

    fireEvent.click(screen.getByText('一般现在时'))

    // :id 路由由同一 Tenses 组件承接，以详情视图特征断言导航成功
    expect(screen.getByText('返回时态列表')).toBeTruthy()
    expect(screen.getByRole('heading', { name: '句型结构' })).toBeTruthy()
  })

  it('列表视图返回按钮 → 语法首页', () => {
    renderAt()

    fireEvent.click(screen.getByText('返回语法首页'))

    expect(screen.getByText('grammar-home-page')).toBeTruthy()
  })
})

describe('Tenses · 详情视图', () => {
  it('路由带 id=simplePresent：时态名/徽标、句型结构三段（肯定/否定/疑问）', () => {
    renderAt('/reading/grammar/tenses/simplePresent')

    expect(screen.getByRole('heading', { name: '一般现在时' })).toBeTruthy()
    expect(screen.getByText('返回时态列表')).toBeTruthy()
    expect(screen.getByRole('heading', { name: '句型结构' })).toBeTruthy()

    for (const label of ['肯定句', '否定句', '疑问句']) {
      expect(screen.getByText(label)).toBeTruthy()
    }
    for (const type of ['affirmative', 'negative', 'question']) {
      expect(screen.getByText(SIMPLE_PRESENT.structure[type].formula)).toBeTruthy()
    }
  })

  it('无效 id → 「没有找到该时态」兜底与返回按钮', () => {
    renderAt('/reading/grammar/tenses/nope')

    expect(screen.getByText('没有找到该时态')).toBeTruthy()
    expect(screen.getByText('返回时态列表')).toBeTruthy()
  })
})
