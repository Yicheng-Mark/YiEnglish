// @vitest-environment jsdom
// 阅读文章卡测试：字段渲染（分类标签/英文标题/中文标题/描述/年份词数）、
// enTitle 缺省回退 title、卡片点击回调、收藏按钮（阻止冒泡 + aria 态）、
// 阅读进度行条件渲染。lastReadAt 用固定历史日期（格式化为「N月N日」，
// 与今天相隔足够远，无跨天窗口）；formatLastRead 保持真实。
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ArticleCard from './ArticleCard'

const ARTICLE = {
  id: 'a1',
  title: '锚与海',
  enTitle: 'Anchor and Sea',
  cnTitle: '锚与海',
  category: '科技',
  year: 2026,
  wordCount: 320,
  description: '一篇关于锚与海的短文。',
}

function renderCard(props = {}) {
  const p = { article: ARTICLE, onClick: vi.fn(), onToggleBookmark: vi.fn(), ...props }
  return { ...render(<ArticleCard {...p} />), props: p }
}

describe('ArticleCard · 字段渲染', () => {
  it('分类标签、英文标题、中文标题、描述、年份与词数齐备', () => {
    renderCard()

    expect(screen.getByText('科技')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Anchor and Sea' })).toBeTruthy()
    expect(screen.getByText('锚与海')).toBeTruthy()
    expect(screen.getByText('一篇关于锚与海的短文。')).toBeTruthy()
    expect(screen.getByText('2026')).toBeTruthy()
    expect(screen.getByText('320 词')).toBeTruthy()
  })

  it('enTitle 缺省时回退 title 作为标题', () => {
    renderCard({ article: { ...ARTICLE, enTitle: undefined } })
    expect(screen.getByRole('heading', { name: '锚与海' })).toBeTruthy()
  })

  it('未读（readPercent=0）不渲染进度行；已读显示百分比与最近阅读日期', () => {
    const { rerender } = renderCard()

    expect(screen.queryByText(/已读/)).toBeNull()

    rerender(
      <ArticleCard
        article={ARTICLE}
        readPercent={45}
        lastReadAt="2026-01-15T10:00:00Z"
        onClick={() => {}}
        onToggleBookmark={() => {}}
      />
    )
    expect(screen.getByText('已读 45% · 1月15日')).toBeTruthy()
  })
})

describe('ArticleCard · 交互', () => {
  it('点击卡片 → onClick(article.id)', () => {
    const { props } = renderCard()
    fireEvent.click(screen.getByRole('heading', { name: 'Anchor and Sea' }))
    expect(props.onClick).toHaveBeenCalledWith('a1')
  })

  it('点击收藏按钮 → onToggleBookmark(article.id) 且不触发卡片 onClick', () => {
    const { props } = renderCard()

    fireEvent.click(screen.getByLabelText('收藏文章'))

    expect(props.onToggleBookmark).toHaveBeenCalledWith('a1')
    expect(props.onClick).not.toHaveBeenCalled()
  })

  it('已收藏态：aria-label 切为「取消收藏」', () => {
    renderCard({ isBookmarked: true })
    expect(screen.getByLabelText('取消收藏')).toBeTruthy()
    expect(screen.queryByLabelText('收藏文章')).toBeNull()
  })
})
