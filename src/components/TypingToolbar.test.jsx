// @vitest-environment jsdom
// 打字页工具栏测试。核心回归锚点：章节菜单当前章高亮用
// `ch.id === Number(currentChapterId)` —— ch.id 是数字、currentChapterId 来自路由参数
// 是字符串，修复前严格相等（ch.id === currentChapterId）永远 false，当前章永不高亮。
// 传 currentChapterId="2" 断言第 3 章条目（id=2）带 dropdown-item-active，旧代码下必失败。
// 另覆盖：章节菜单开合与 switchChapter 导航、循环次数菜单 updateConfig、
// 配置开关 toggleConfig、词本模式下章节入口隐藏。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'

import TypingToolbar from './TypingToolbar'

const CHAPTERS = [
  { id: 0, name: '第 1 章' },
  { id: 1, name: '第 2 章' },
  { id: 2, name: '第 3 章' },
  { id: 3, name: '第 4 章' },
]

const BASE_CONFIG = {
  wordRepeatCount: 1,
  soundEnabled: true,
  showTranslation: false,
  hideEnglish: false,
  autoRemoveErrorWord: false,
}

// 路由探针：与工具栏同路由渲染，switchChapter 后显示当前 pathname
function RouteWithToolbar(p) {
  return (
    <>
      <TypingToolbar {...p} />
      <div data-testid="location">{useLocation().pathname}</div>
    </>
  )
}

function renderToolbar(overrides = {}) {
  const p = {
    dictId: 'junior',
    currentChapterId: '2', // 路由参数：字符串
    chapters: CHAPTERS,
    config: BASE_CONFIG,
    toggleConfig: vi.fn(),
    updateConfig: vi.fn(),
    onOpenWrongBook: vi.fn(),
    onDeleteCurrentWord: undefined,
    onToggleFavorite: undefined,
    isCurrentWordFavorited: false,
    isErrorBookMode: false,
    isReadingWordBookMode: false,
    isCorpusWordBookMode: false,
    isFavoriteWordBookMode: false,
    ...overrides,
  }
  const utils = render(
    <MemoryRouter initialEntries={['/typing/junior/2']}>
      <Routes>
        <Route path="/typing/:dictId/:chapterId" element={<RouteWithToolbar {...p} />} />
      </Routes>
    </MemoryRouter>
  )
  return { ...utils, props: p }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('TypingToolbar · 章节菜单（回归：字符串路由参数 vs 数字章节 id）', () => {
  it('currentChapterId="2"（字符串）→ id=2 的第 3 章条目 dropdown-item-active，其余 inactive', () => {
    renderToolbar()
    fireEvent.click(screen.getByTitle('切换章节'))

    const active = screen.getByText('第 3 章')
    expect(active.className).toContain('dropdown-item-active')
    expect(active.className).not.toContain('dropdown-item-inactive')

    for (const name of ['第 1 章', '第 2 章', '第 4 章']) {
      const item = screen.getByText(name)
      expect(item.className).toContain('dropdown-item-inactive')
      expect(item.className).not.toContain('dropdown-item-active')
    }
  })

  it('点选第 4 章 → 菜单收起并导航 /typing/junior/3', () => {
    renderToolbar()
    fireEvent.click(screen.getByTitle('切换章节'))
    fireEvent.click(screen.getByText('第 4 章'))

    expect(screen.queryByText('第 1 章')).toBeNull() // 菜单已关
    expect(screen.getByTestId('location').textContent).toBe('/typing/junior/3')
  })

  it('词本模式（错题本）下不渲染章节入口', () => {
    renderToolbar({ isErrorBookMode: true })
    expect(screen.queryByTitle('切换章节')).toBeNull()
    // 普通词典模式的功能开关同样让位：单词循环仍可用
    expect(screen.getByTitle('单词循环次数')).toBeTruthy()
  })
})

describe('TypingToolbar · 单词循环次数菜单', () => {
  it('默认收起；点开展示 5 档选项，当前档（×1）高亮', () => {
    renderToolbar()
    expect(screen.queryByText('无限')).toBeNull()

    fireEvent.click(screen.getByTitle('单词循环次数'))

    // 选项文案包在 <span> 里，取所在 button 断言高亮类
    expect(screen.getByText('1次').closest('button').className).toContain('dropdown-item-active')
    expect(screen.getByText('无限').closest('button').className).toContain('dropdown-item-inactive')
  })

  it('选「无限」→ updateConfig("wordRepeatCount", 0) 并收起菜单', () => {
    const { props: p } = renderToolbar()
    fireEvent.click(screen.getByTitle('单词循环次数'))
    fireEvent.click(screen.getByText('无限'))

    expect(p.updateConfig).toHaveBeenCalledWith('wordRepeatCount', 0)
    expect(screen.queryByText('1次')).toBeNull()
  })

  it('wordRepeatCount=0 时按钮显示 ∞', () => {
    renderToolbar({ config: { ...BASE_CONFIG, wordRepeatCount: 0 } })
    expect(screen.getByTitle('单词循环次数').textContent).toContain('∞')
  })
})

describe('TypingToolbar · 配置开关与辅助按钮', () => {
  it('音效/中文/英文开关点击 → 各自 toggleConfig 一次', () => {
    const { props: p } = renderToolbar()

    // BASE_CONFIG：soundEnabled=true / showTranslation=false / hideEnglish=false
    fireEvent.click(screen.getByTitle('关闭音效'))
    fireEvent.click(screen.getByTitle('显示中文'))
    fireEvent.click(screen.getByTitle('隐藏英文'))

    expect(p.toggleConfig).toHaveBeenCalledTimes(3)
    expect(p.toggleConfig).toHaveBeenNthCalledWith(1, 'soundEnabled')
    expect(p.toggleConfig).toHaveBeenNthCalledWith(2, 'showTranslation')
    expect(p.toggleConfig).toHaveBeenNthCalledWith(3, 'hideEnglish')
  })

  it('错题本按钮回调 onOpenWrongBook；收藏回调透传并按收藏态切标题', () => {
    const { props: p } = renderToolbar({ onToggleFavorite: vi.fn() })
    fireEvent.click(screen.getByTitle('错题本'))
    expect(p.onOpenWrongBook).toHaveBeenCalledTimes(1)

    const favBtn = screen.getByTitle('收藏单词')
    fireEvent.click(favBtn)
    expect(p.onToggleFavorite).toHaveBeenCalledTimes(1)

    renderToolbar({ onToggleFavorite: vi.fn(), isCurrentWordFavorited: true })
    expect(screen.getByTitle('取消收藏')).toBeTruthy()
  })

  it('错题本模式渲染自动消除与移除按钮，点击走 toggleConfig / onDeleteCurrentWord', () => {
    const { props: p } = renderToolbar({
      isErrorBookMode: true,
      onDeleteCurrentWord: vi.fn(),
    })

    const autoBtn = screen.getByTitle(/自动消除：关闭/)
    fireEvent.click(autoBtn)
    expect(p.toggleConfig).toHaveBeenCalledWith('autoRemoveErrorWord')

    const removeBtn = screen.getByTitle('练熟了，移出错题本')
    fireEvent.click(removeBtn)
    expect(p.onDeleteCurrentWord).toHaveBeenCalledTimes(1)
  })
})
