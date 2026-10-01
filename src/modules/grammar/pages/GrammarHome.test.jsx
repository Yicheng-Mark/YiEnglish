// @vitest-environment jsdom
// 语法首页测试（纯静态数据页，grammarData 真实静态导入）：标题与元信息、
// 学习路径条、三大模块卡片（STEP 编号 + 数据统计）、模块卡片导航、返回列表。
import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import GrammarHome from './GrammarHome'
import { moduleConfig, metadata } from '../data/grammarData.jsx'

// 路由探针：与页面同挂一个 catch-all，导航后显示当前 pathname
function Probe() {
  return <div data-testid="location">{useLocation().pathname}</div>
}

function renderHome() {
  return render(
    <MemoryRouter initialEntries={['/reading/grammar']}>
      <Routes>
        <Route path="/reading/grammar" element={<GrammarHome />} />
        <Route path="/reading/grammar/*" element={<Probe />} />
        <Route path="/reading" element={<div>reading-list-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('GrammarHome · 静态渲染', () => {
  it('标题、描述与三大模块卡片（名称 + STEP + 数据统计）齐备', () => {
    renderHome()

    expect(screen.getByRole('heading', { name: metadata.title })).toBeTruthy()
    expect(screen.getByText(metadata.description)).toBeTruthy()

    for (const mod of moduleConfig) {
      expect(screen.getByRole('heading', { name: mod.name })).toBeTruthy()
      expect(screen.getByText(`STEP ${mod.step}`)).toBeTruthy()
      expect(screen.getByText(mod.nameEn)).toBeTruthy()
      for (const s of mod.stats) {
        expect(screen.getByText(s.value)).toBeTruthy()
        expect(screen.getByText(s.label)).toBeTruthy()
      }
    }
  })

  it('学习路径条渲染三步模块名', () => {
    renderHome()
    const nav = screen.getByLabelText('学习路径')
    for (const mod of moduleConfig) {
      expect(nav.textContent).toContain(mod.name)
    }
  })

  it('页脚显示模块数与版本号', () => {
    renderHome()
    expect(screen.getByText(`${metadata.modules.length} 大模块 · 由词到句的完整体系`)).toBeTruthy()
    expect(screen.getByText(`v${metadata.version}`)).toBeTruthy()
  })
})

describe('GrammarHome · 导航', () => {
  it('点模块卡片（词性）→ 进入 /reading/grammar/parts-of-speech', () => {
    renderHome()

    fireEvent.click(screen.getByRole('heading', { name: '词性' }))

    expect(screen.getByTestId('location').textContent).toBe('/reading/grammar/parts-of-speech')
  })

  it('返回列表 → /reading', () => {
    renderHome()

    fireEvent.click(screen.getByText('返回列表'))

    expect(screen.getByText('reading-list-page')).toBeTruthy()
  })
})
