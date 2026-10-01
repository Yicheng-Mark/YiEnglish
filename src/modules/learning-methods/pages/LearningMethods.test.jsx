// @vitest-environment jsdom
// 学习方法模块测试（真实 JSON 静态导入，覆盖 Home + Detail 两个页面）：
// 首页标题/方法卡网格（名称 + 证据等级 + 核心数据）、对比数据区、每日流程区、
// 卡片导航 /learning-methods/:id；详情页路由参数命中对应方法与无效 id 兜底。
import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import LearningMethodsHome from './LearningMethodsHome'
import MethodDetail from './MethodDetail'
import methodData from '../../../data/english_learning_methods_data.json'

function renderAt(path = '/learning-methods') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/learning-methods" element={<LearningMethodsHome />} />
        <Route path="/learning-methods/:id" element={<MethodDetail />} />
      </Routes>
    </MemoryRouter>
  )
}

describe('LearningMethodsHome · 首页', () => {
  it('标题、来源与全部方法卡（名称 + 英文名 + 证据等级）渲染', () => {
    renderAt()

    expect(screen.getByRole('heading', { name: methodData.title })).toBeTruthy()
    expect(screen.getByText(methodData.source)).toBeTruthy()

    for (const method of methodData.methods) {
      expect(screen.getByRole('heading', { name: method.name })).toBeTruthy()
      expect(screen.getByText(method.name_en)).toBeTruthy()
      // 证据等级跨卡重复（3 个「中强」），按卡片范围断言
      const card = screen.getByRole('heading', { name: method.name }).closest('button')
      expect(card.textContent).toContain(method.evidence_level)
    }
  })

  it('方法卡核心数据取 core_data 前两项（数值 + 指标名）', () => {
    renderAt()

    const first = methodData.methods[0]
    const card = screen.getByRole('heading', { name: first.name }).closest('button')
    const [s1, s2] = first.core_data.slice(0, 2)
    expect(card.textContent).toContain(s1.value)
    expect(card.textContent).toContain(s1.metric)
    expect(card.textContent).toContain(s2.value)
  })

  it('对比数据区与每日流程区渲染', () => {
    renderAt()

    expect(screen.getByRole('heading', { name: '科学方法 vs 低效方法' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: '每日 15-20 分钟科学记忆流程' })).toBeTruthy()
    // 每日流程步骤卡：活动名 + 各自时长（时长跨步骤重复，按步骤卡范围断言）
    for (const step of methodData.minimum_effective_dose.daily_routine) {
      const stepCard = screen.getByText(step.activity).closest('div')
      expect(stepCard.textContent).toContain(step.duration)
    }
  })

  it('点方法卡 → 进入 /learning-methods/:id 详情', () => {
    renderAt()

    fireEvent.click(screen.getByRole('heading', { name: methodData.methods[0].name }))

    // 详情页特征：证据等级徽标 + 返回按钮
    expect(screen.getByText(`证据等级: ${methodData.methods[0].evidence_level}`)).toBeTruthy()
    expect(screen.getByText('返回列表')).toBeTruthy()
  })
})

describe('MethodDetail · 详情页', () => {
  it('路由 id=1：渲染方法名/英文名与核心数据区', () => {
    renderAt('/learning-methods/1')
    const method = methodData.methods[0]

    expect(screen.getByRole('heading', { name: method.name })).toBeTruthy()
    expect(screen.getByText(method.name_en)).toBeTruthy()
    expect(screen.getByRole('heading', { name: '核心数据' })).toBeTruthy()
    for (const d of method.core_data) {
      expect(screen.getByText(d.value)).toBeTruthy()
      expect(screen.getByText(d.metric)).toBeTruthy()
    }
  })

  it('路由参数是字符串而数据 id 是数字：/learning-methods/2 命中第 2 个方法', () => {
    renderAt('/learning-methods/2')
    expect(screen.getByRole('heading', { name: methodData.methods[1].name })).toBeTruthy()
  })

  it('无效 id → 「没有找到该学习方法」兜底与返回按钮', () => {
    renderAt('/learning-methods/999')

    expect(screen.getByText('没有找到该学习方法')).toBeTruthy()
    expect(screen.getByText('返回学习方法')).toBeTruthy()
  })
})
