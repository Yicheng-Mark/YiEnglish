// @vitest-environment jsdom
// 上下词预览测试：双向边界（仅下词/仅上词/双无返回 null）、词名渲染、
// 释义取数组首条且按分隔符截断、hideEnglish 遮挡（词名替换为占位块）。
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import NextWordPreview from './NextWordPreview'

const PREV = { name: 'anchor', trans: ['[n] 锚；使停泊'] }
const NEXT = { name: 'ocean', trans: ['[n] 海洋', '[n] 大海'] }

function renderPreview(props = {}) {
  return render(
    <NextWordPreview
      prevWord={null}
      nextWord={null}
      showTranslation={false}
      hideEnglish={false}
      {...props}
    />
  )
}

describe('NextWordPreview · 边界', () => {
  it('上下词都无 → 返回 null，不渲染任何元素', () => {
    const { container } = renderPreview()
    expect(container.firstChild).toBeNull()
  })

  it('仅有下一词：渲染 next 词名，上一侧留空', () => {
    const { container } = renderPreview({ nextWord: NEXT })

    expect(screen.getByText('ocean')).toBeTruthy()
    expect(container.textContent).not.toContain('anchor')
  })

  it('仅有上一词：渲染 prev 词名', () => {
    renderPreview({ prevWord: PREV })
    expect(screen.getByText('anchor')).toBeTruthy()
    expect(screen.queryByText('ocean')).toBeNull()
  })
})

describe('NextWordPreview · 释义与遮挡', () => {
  it('showTranslation：释义取数组首条，按「；」截断到首个义项', () => {
    renderPreview({ prevWord: PREV, nextWord: NEXT, showTranslation: true })

    expect(screen.getByText('[n] 锚')).toBeTruthy() // 「；使停泊」被截断
    expect(screen.getByText('[n] 海洋')).toBeTruthy() // 第二条 [n] 大海 不显示
    expect(screen.queryByText('[n] 海洋; [n] 大海')).toBeNull()
  })

  it('showTranslation=false：只显示词名不显示释义', () => {
    renderPreview({ prevWord: PREV, nextWord: NEXT, showTranslation: false })

    expect(screen.getByText('anchor')).toBeTruthy()
    expect(screen.queryByText('[n] 锚')).toBeNull()
  })

  it('hideEnglish：词名不显示（占位块替代），释义不受遮挡影响', () => {
    renderPreview({ prevWord: PREV, nextWord: NEXT, showTranslation: true, hideEnglish: true })

    expect(screen.queryByText('anchor')).toBeNull()
    expect(screen.queryByText('ocean')).toBeNull()
    expect(screen.getByText('[n] 锚')).toBeTruthy()
    expect(screen.getByText('[n] 海洋')).toBeTruthy()
  })

  it('trans 为空串/缺省：释义行不渲染内容', () => {
    renderPreview({ nextWord: { name: 'bare', trans: '' }, showTranslation: true })
    expect(screen.getByText('bare')).toBeTruthy()
    expect(screen.queryByText('[n]')).toBeNull()
  })
})
