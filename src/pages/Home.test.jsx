// @vitest-environment jsdom
// 词库首页测试：核心区块（标题/分类下拉/双搜索框）、五大功能词本卡片（桌面端独立卡片）、
// 真实 dictionaryMeta 词库入口渲染与点击导航、分类过滤/搜索过滤/只看收藏。
// 词本计数 utils、useWordSearchIndex、useFavorites、useIsMobile 全 mock（hoisted 可控）；
// dictionaryMeta / categories 保持真实（meta.js 是纯数据注册表）。
// 注意：meta.js 顶部 import 了 errorBook/readingWordBook/corpusWordBook/reviewCards 的
// 具名导出，mock 工厂必须把这些导出一并补齐，否则 meta.js 求值即炸。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  getErrorBookCount: vi.fn(() => 3),
  loadErrorBookAsDictionary: vi.fn(() => ({ chapters: [] })),
  getReadingWordBookCount: vi.fn(() => 7),
  loadReadingWordBookAsDictionary: vi.fn(() => ({ chapters: [] })),
  getCorpusWordBookCount: vi.fn(() => 4),
  loadCorpusWordBookAsDictionary: vi.fn(() => ({ chapters: [] })),
  getDueReviewCount: vi.fn(() => 5),
  getTotalReviewCount: vi.fn(() => 12),
  getFavoriteWordsCount: vi.fn(() => 2),
  loadDictionary: vi.fn(() => Promise.resolve({})),
  setShowWordResults: vi.fn(),
  retryIndexBuild: vi.fn(),
  favorites: ['junior'],
  toggleFavorite: vi.fn(),
}))

vi.mock('../utils/errorBook.js', () => ({
  getErrorBookCount: mocks.getErrorBookCount,
  loadErrorBookAsDictionary: mocks.loadErrorBookAsDictionary,
}))
vi.mock('../utils/readingWordBook.js', () => ({
  getReadingWordBookCount: mocks.getReadingWordBookCount,
  loadReadingWordBookAsDictionary: mocks.loadReadingWordBookAsDictionary,
}))
vi.mock('../utils/corpusWordBook.js', () => ({
  getCorpusWordBookCount: mocks.getCorpusWordBookCount,
  loadCorpusWordBookAsDictionary: mocks.loadCorpusWordBookAsDictionary,
}))
vi.mock('../utils/reviewCards.js', () => ({
  getDueReviewCount: mocks.getDueReviewCount,
  getTotalReviewCount: mocks.getTotalReviewCount,
}))
vi.mock('../utils/favoriteWords.js', () => ({
  getFavoriteWordsCount: mocks.getFavoriteWordsCount,
}))
vi.mock('../utils/loadDictionary.js', () => ({ loadDictionary: mocks.loadDictionary }))
vi.mock('../hooks/useWordSearchIndex.js', () => ({
  default: () => ({
    results: [],
    showResults: false,
    setShowResults: mocks.setShowWordResults,
    indexedCount: 0,
    buildFailed: false,
    retry: mocks.retryIndexBuild,
  }),
}))
vi.mock('../utils/favoriteDicts.js', () => ({
  useFavorites: () => ({
    favorites: mocks.favorites,
    isFavorite: (id) => mocks.favorites.includes(id),
    toggleFavorite: mocks.toggleFavorite,
  }),
}))
vi.mock('../hooks/useIsMobile.js', () => ({ default: () => false }))

import Home from './Home'

function renderHome() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<Home />} />
        {/* 词库卡片点击导航的落点探针 */}
        <Route path="/dict/:id" element={<div>dict-page</div>} />
        <Route path="/wordbooks" element={<div>wordbooks-page</div>} />
        <Route path="/review/setup/:bookId" element={<div>review-setup-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

// 下拉菜单项点击：同名文案会同时命中词库卡上的分类标签，取 dropdown-menu 内那个按钮
function clickDropdownItem(text) {
  const item = screen.getAllByText(text).find((el) => el.closest('.dropdown-menu'))
  if (!item) throw new Error(`dropdown 菜单项不存在: ${text}`)
  fireEvent.click(item)
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
})

describe('Home · 核心区块渲染', () => {
  it('标题、全部分类按钮、词库/单词双搜索框齐备', () => {
    renderHome()

    // h1 内含 <br>，文本被拆分，按 heading 整体 textContent 断言
    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading.textContent).toContain('选择词库')
    expect(heading.textContent).toContain('开始练习')
    expect(screen.getByText('全部分类')).toBeTruthy()
    expect(screen.getByPlaceholderText('搜索词库名称、描述...')).toBeTruthy()
    expect(screen.getByPlaceholderText('搜索单词...')).toBeTruthy()
  })

  it('桌面端渲染五大功能词本独立卡片，待复习数与词数经 util 计数透传', () => {
    renderHome()

    expect(screen.getByText('复习计划')).toBeTruthy()
    expect(screen.getByText('错题本')).toBeTruthy()
    expect(screen.getByText('阅读词本')).toBeTruthy()
    expect(screen.getByText('语料词本')).toBeTruthy()
    expect(screen.getByText('收藏词本')).toBeTruthy()

    // ReviewCard：待复习角标 + 汇总文案（mock：due=5 / total=12）
    expect(screen.getByText('5')).toBeTruthy()
    expect(screen.getByText('5 个单词待复习（共 12 个）')).toBeTruthy()
    // FeatureBookCard：阅读词本已积累词数文案（mock：7）
    expect(screen.getByText('已积累 7 个词汇')).toBeTruthy()
  })

  it('真实词库入口渲染元信息（初中英语词汇：71 章 · 1757 词），点击进入 /dict/junior', async () => {
    renderHome()

    const juniorCard = screen.getByText('初中英语词汇')
    expect(screen.getByText('71 章 · 1757 词')).toBeTruthy()

    await act(async () => {
      fireEvent.click(juniorCard)
    })
    expect(await screen.findByText('dict-page')).toBeTruthy()
    // 点击时记录滚动位置供返回恢复
    expect(sessionStorage.getItem('lf_wordlib_scroll_y')).toBe('0')
  })
})

describe('Home · 词库过滤', () => {
  it('词库名搜索：输入「中考」只剩中考核心词汇卡', () => {
    renderHome()
    expect(screen.getByText('初中英语词汇')).toBeTruthy()

    fireEvent.change(screen.getByPlaceholderText('搜索词库名称、描述...'), {
      target: { value: '中考' },
    })

    expect(screen.queryByText('初中英语词汇')).toBeNull()
    expect(screen.getByText('中考英语核心词汇')).toBeTruthy()
  })

  it('分类下拉选「大学英语」：非大学英语词库消失，功能词本卡片随之隐藏', () => {
    renderHome()
    expect(screen.getByText('错题本')).toBeTruthy() // 全部状态下功能词本可见

    fireEvent.click(screen.getByText('全部分类'))
    clickDropdownItem('大学英语')

    expect(screen.getByText('英语4级')).toBeTruthy()
    expect(screen.queryByText('初中英语词汇')).toBeNull()
    expect(screen.queryByText('错题本')).toBeNull() // 功能词本不属大学英语分类
  })

  it('只看收藏：仅显示 mock 收藏中的 junior 词库，按钮文案切换', () => {
    renderHome()

    fireEvent.click(screen.getByText('只看收藏'))

    expect(screen.getByText('已收藏')).toBeTruthy()
    expect(screen.getByText('初中英语词汇')).toBeTruthy()
    expect(screen.queryByText('中考英语核心词汇')).toBeNull()
  })
})
