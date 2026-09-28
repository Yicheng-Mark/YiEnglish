// @vitest-environment jsdom
// WordBooks 功能词本列表页测试：五个功能词本卡片、按 fixture 计数渲染状态文案与
// 徽标（review/error-book 才有徽标）、空数据引导文案、卡片点击导航到 /review/setup/:id。
// 五个词本计数 util 全 mock；导航用 MemoryRouter + 降落页探针断言。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'

// 计数通过 hoisted 闭包注入：mock 工厂在 import 期求值，具体数值每用例再改
const counts = vi.hoisted(() => ({
  reviewDue: 0,
  reviewTotal: 0,
  errorBook: 0,
  readingWord: 0,
  corpusWord: 0,
  favoriteWord: 0,
}))

vi.mock('../utils/reviewCards', () => ({
  getDueReviewCount: () => counts.reviewDue,
  getTotalReviewCount: () => counts.reviewTotal,
}))
vi.mock('../utils/errorBook', () => ({ getErrorBookCount: () => counts.errorBook }))
vi.mock('../utils/readingWordBook', () => ({
  getReadingWordBookCount: () => counts.readingWord,
}))
vi.mock('../utils/corpusWordBook', () => ({
  getCorpusWordBookCount: () => counts.corpusWord,
}))
vi.mock('../utils/favoriteWords', () => ({ getFavoriteWordsCount: () => counts.favoriteWord }))

import WordBooks from './WordBooks'

function Probe() {
  const params = useParams()
  return <div data-testid="probe">{params.bookId ?? ''}</div>
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/wordbooks']}>
      <Routes>
        <Route path="/wordbooks" element={<WordBooks />} />
        <Route path="/review/setup/:bookId" element={<Probe />} />
        <Route path="/word" element={<div>word-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

beforeEach(() => {
  Object.assign(counts, {
    reviewDue: 0,
    reviewTotal: 0,
    errorBook: 0,
    readingWord: 0,
    corpusWord: 0,
    favoriteWord: 0,
  })
})

describe('WordBooks · 功能词本列表', () => {
  it('渲染五个功能词本卡片（标题 + 分类标签）', () => {
    renderPage()

    for (const title of ['复习计划', '错题本', '阅读词本', '语料词本', '收藏词本']) {
      expect(screen.getByText(title)).toBeTruthy()
    }
    expect(screen.getByText('SM-2 智能复习')).toBeTruthy()
    expect(screen.getByText('我的错题')).toBeTruthy()
    expect(screen.getByText('功能词本')).toBeTruthy()
  })

  it('有数据 → 各词本状态文案带计数，review/error-book 显示数字徽标', () => {
    Object.assign(counts, {
      reviewDue: 3,
      reviewTotal: 10,
      errorBook: 5,
      readingWord: 7,
      corpusWord: 0,
      favoriteWord: 2,
    })
    renderPage()

    expect(screen.getByText('3 个单词待复习（共 10 个）')).toBeTruthy()
    expect(screen.getByText('共 5 个待复习单词')).toBeTruthy()
    expect(screen.getByText('已积累 7 个词汇')).toBeTruthy()
    expect(screen.getByText('观看语料视频，在真实语境中掌握单词')).toBeTruthy()
    expect(screen.getByText('已收藏 2 个词汇')).toBeTruthy()

    // 徽标是仅含数字的 span：3（review）与 5（error-book）各出现一次
    expect(screen.getByText('3')).toBeTruthy()
    expect(screen.getByText('5')).toBeTruthy()
  })

  it('review 有词但今日无到期 → 「今日复习已完成 ✓」且无徽标', () => {
    Object.assign(counts, { reviewDue: 0, reviewTotal: 10 })
    renderPage()

    expect(screen.getByText('今日复习已完成 ✓')).toBeTruthy()
    expect(screen.queryByText('0')).toBeNull()
  })

  it('全部为空 → 引导文案，不出现任何数字徽标', () => {
    renderPage()

    expect(screen.getByText('开始练习后会自动加入复习')).toBeTruthy()
    expect(screen.getByText('暂无错题，去练习吧！')).toBeTruthy()
    expect(screen.getByText('精选文章，在阅读中自然掌握单词')).toBeTruthy()
    expect(screen.getByText('观看语料视频，在真实语境中掌握单词')).toBeTruthy()
    expect(screen.getByText('练习中收藏感兴趣的单词')).toBeTruthy()
    // 仅含数字的文本节点（徽标）不应存在
    expect(
      screen.queryByText((content, element) => element?.tagName === 'SPAN' && /^\d+$/.test(content))
    ).toBeNull()
  })

  it('点击卡片 → /review/setup/:bookId', () => {
    renderPage()

    fireEvent.click(screen.getByText('收藏词本'))
    expect(screen.getByTestId('probe').textContent).toBe('favorite-words')
  })

  it('返回按钮 → /word', () => {
    renderPage()

    fireEvent.click(screen.getByText('返回词库列表'))
    expect(screen.getByText('word-page')).toBeTruthy()
  })
})
