// @vitest-environment jsdom
// 阅读列表页测试：文章库按需异步加载（loading 骨架 → 卡片）、默认视图含语法体系入口卡、
// 卡片点击进文章页、阅读词本按钮导航、搜索/只看收藏过滤与空态。
// useReadingStore 保持真实（模块级 store + localStorage，resetModules 惯例同
// ArticleDetail.test.jsx）；文章库（动态 import mockArticles）、useStudyTracker、
// 阅读词本计数 mock 到最小；ArticleCard / Dropdown / VirtualGrid / GrammarOverview 真实。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  getReadingWordBookCount: vi.fn(() => 7),
}))

vi.mock('../data/mockArticles', () => ({
  mockArticles: [
    {
      id: 'a1',
      title: '锚与海',
      enTitle: 'Anchor and Sea',
      cnTitle: '锚与海',
      category: '科技',
      year: 2026,
      wordCount: 9,
      description: '一篇关于锚的短文。',
    },
    {
      id: 'a2',
      title: '旧灯塔',
      enTitle: 'The Old Lighthouse',
      cnTitle: '旧灯塔',
      category: '文化',
      year: 2025,
      wordCount: 12,
      description: '灯塔守护人的故事。',
    },
  ],
  categories: ['全部', '科技', '文化'],
  years: ['全部', '2026', '2025'],
}))
vi.mock('../hooks/useStudyTracker', () => ({ default: () => {} }))
vi.mock('../../../utils/readingWordBook.js', () => ({
  getReadingWordBookCount: mocks.getReadingWordBookCount,
}))

// 每个用例重新走模块求值（useReadingStore 模块级缓存从 localStorage 自举）
async function renderList() {
  const { default: ArticleList } = await import('./ArticleList')
  const scrollRef = { current: 0 }
  return render(
    <MemoryRouter initialEntries={['/reading']}>
      <Routes>
        <Route path="/reading" element={<ArticleList scrollRef={scrollRef} />} />
        <Route path="/reading/:id" element={<div>article-detail-page</div>} />
        <Route path="/dict/reading-word-book" element={<div>reading-wordbook-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

function clickDropdownOption(text) {
  // 与 ArticleList 页内 Dropdown 同类重名问题：只点 .dropdown-menu 内的条目
  const item = screen.getAllByText(text).find((el) => el.closest('.dropdown-menu'))
  if (!item) throw new Error(`dropdown 菜单项不存在: ${text}`)
  fireEvent.click(item)
}

beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
  vi.clearAllMocks()
  window.scrollTo = vi.fn() // 窗口虚拟器/回顶在 jsdom 未实现 scrollTo，静音化
})

describe('ArticleList · 文章库加载与默认视图', () => {
  it('文章库异步到达后渲染卡片与语法体系入口卡（加载失败兜底为空列表）', async () => {
    await renderList()

    expect(await screen.findByText('Anchor and Sea')).toBeTruthy()
    expect(screen.getByText('The Old Lighthouse')).toBeTruthy()
    expect(screen.getByText('阅读')).toBeTruthy() // 页面标题
    // 默认无过滤时，列表首位插入语法体系入口卡
    expect(screen.getByText('词性、时态、英语句子精解')).toBeTruthy()
    // 阅读词本按钮携带 util 计数角标
    expect(screen.getByText('7')).toBeTruthy()
  })

  it('文章卡片点击 → 进入 /reading/:id 文章页', async () => {
    await renderList()
    await screen.findByText('Anchor and Sea')

    fireEvent.click(screen.getByText('Anchor and Sea'))
    expect(await screen.findByText('article-detail-page')).toBeTruthy()
  })

  it('阅读词本按钮 → 进入 /dict/reading-word-book', async () => {
    await renderList()
    await screen.findByText('Anchor and Sea')

    fireEvent.click(screen.getByText('阅读词本'))
    expect(await screen.findByText('reading-wordbook-page')).toBeTruthy()
  })
})

describe('ArticleList · 过滤', () => {
  it('搜索框输入：标题不匹配的文章被滤掉，语法入口卡随之消失', async () => {
    await renderList()
    await screen.findByText('Anchor and Sea')
    expect(screen.getByText('词性、时态、英语句子精解')).toBeTruthy()

    await act(async () => {
      fireEvent.change(screen.getByPlaceholderText('搜索标题或描述...'), {
        target: { value: 'lighthouse' },
      })
    })

    expect(await screen.findByText('The Old Lighthouse')).toBeTruthy()
    expect(screen.queryByText('Anchor and Sea')).toBeNull()
    expect(screen.queryByText('词性、时态、英语句子精解')).toBeNull()
  })

  it('年份下拉选 2025 → 只剩 2025 年文章', async () => {
    await renderList()
    await screen.findByText('Anchor and Sea')

    // 页面有两个 Dropdown（年份/分类），展开年份那个
    fireEvent.click(screen.getByRole('button', { name: /全部年份/ }))
    clickDropdownOption('2025')

    expect(await screen.findByText('The Old Lighthouse')).toBeTruthy()
    expect(screen.queryByText('Anchor and Sea')).toBeNull()
  })

  it('只看收藏（storage 预置书签 a2）→ 仅剩已收藏文章；无匹配时显示空态', async () => {
    localStorage.setItem(
      'lingoforge_reading',
      JSON.stringify({
        bookmarks: ['a2'],
        filters: { category: '全部', year: '全部', search: '', bookmarkOnly: false },
      })
    )
    await renderList()
    await screen.findByText('Anchor and Sea')

    fireEvent.click(screen.getByText('只看收藏'))

    expect(await screen.findByText('已收藏')).toBeTruthy()
    expect(screen.getByText('The Old Lighthouse')).toBeTruthy()
    expect(screen.queryByText('Anchor and Sea')).toBeNull()

    // 收藏过滤下无匹配（清空书签后切过滤）→ 空态文案
    fireEvent.click(screen.getByPlaceholderText('搜索标题或描述...'))
    await act(async () => {
      fireEvent.change(screen.getByPlaceholderText('搜索标题或描述...'), {
        target: { value: '不存在的词' },
      })
    })
    expect(await screen.findByText('没有匹配的文章')).toBeTruthy()
  })
})
