// @vitest-environment jsdom
// 词性页测试（grammarData 真实静态导入）：列表视图（概述/类别卡网格/子类型计数）、
// 类别卡导航、详情视图（类别头部/定义/子类型列表）、无效 id 兜底。
import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import PartsOfSpeech from './PartsOfSpeech'
import { partsOfSpeech } from '../data/grammarData.jsx'

function renderAt(path = '/reading/grammar/parts-of-speech') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/reading/grammar/parts-of-speech" element={<PartsOfSpeech />} />
        <Route path="/reading/grammar/parts-of-speech/:id" element={<PartsOfSpeech />} />
        <Route path="/reading/grammar" element={<div>grammar-home-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

// 详情 h1 为「名词」+ nameEn span 拼接，按 h1 整体 textContent 断言
function expectNounHeader() {
  const h1 = screen.getByRole('heading', { level: 1 })
  expect(h1.textContent).toContain('名词')
  expect(h1.textContent).toContain('Noun')
}

describe('PartsOfSpeech · 列表视图', () => {
  it('概述区：标题、定义、要点与大类/子类型计数', () => {
    renderAt()

    expect(screen.getByRole('heading', { name: '英语词性分类' })).toBeTruthy()
    expect(screen.getByText(partsOfSpeech.overview.definition)).toBeTruthy()
    for (const point of partsOfSpeech.overview.keyPoints) {
      expect(screen.getByText(point)).toBeTruthy()
    }
    expect(screen.getByText(`${partsOfSpeech.overview.totalCategories} 大词性类别`)).toBeTruthy()
    const subTypeTotal = partsOfSpeech.categories.reduce((sum, c) => sum + c.subTypes.length, 0)
    expect(screen.getByText(`${subTypeTotal} 个子类型`)).toBeTruthy()
  })

  it('类别卡网格：每张卡渲染缩写/中文名/英文名与本卡子类型计数', () => {
    renderAt()

    for (const cat of partsOfSpeech.categories) {
      expect(screen.getByText(cat.abbreviation)).toBeTruthy()
      expect(screen.getByRole('heading', { name: cat.name })).toBeTruthy()
      expect(screen.getByText(cat.nameEn)).toBeTruthy()
      // 卡片整体包含本类别的子类型数（同数字跨卡片重复，按卡片范围断言）
      const card = screen.getByText(cat.nameEn).closest('button')
      expect(card.textContent).toContain(`${cat.subTypes.length} 个子类型`)
    }
  })

  it('点类别卡（名词）→ 进入详情路由（回程按钮与类别头部出现）', () => {
    renderAt()

    fireEvent.click(screen.getByRole('heading', { name: '名词' }))

    expect(screen.getByText('返回词性列表')).toBeTruthy()
    expectNounHeader()
  })
})

describe('PartsOfSpeech · 详情视图', () => {
  it('路由带 id=noun：类别头部、定义与句法功能、子类型列表渲染', () => {
    renderAt('/reading/grammar/parts-of-speech/noun')
    const noun = partsOfSpeech.categories.find((c) => c.id === 'noun')

    expect(screen.getByText('返回词性列表')).toBeTruthy()
    expectNounHeader()
    expect(screen.getByText(noun.definition, { exact: false })).toBeTruthy()
    expect(screen.getByText(noun.function, { exact: false })).toBeTruthy()
    for (const sub of noun.subTypes) {
      expect(screen.getByRole('heading', { name: sub.name })).toBeTruthy()
    }
  })

  it('无效 id → 「没有找到该词性类别」兜底与返回按钮', () => {
    renderAt('/reading/grammar/parts-of-speech/nope')

    expect(screen.getByText('没有找到该词性类别')).toBeTruthy()
    expect(screen.getByText('返回列表')).toBeTruthy()
  })
})
