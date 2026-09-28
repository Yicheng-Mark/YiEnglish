// @vitest-environment jsdom
// ReviewSetup 页面测试：词书统计（词数/章数/今日到期数）、空词本空状态、
// 两种复习入口的导航（打字复习 → /dict/:bookId；选择题三题型 → /review/quiz/:bookId?type=…）。
// loadDictionary 与 reviewCards 全 mock；导航用 MemoryRouter + 降落页探针断言。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  loadDictionary: vi.fn(),
  getDueReviewCount: vi.fn(),
}))

vi.mock('../utils/loadDictionary', () => ({ loadDictionary: mocks.loadDictionary }))
vi.mock('../utils/reviewCards', () => ({ getDueReviewCount: mocks.getDueReviewCount }))

import ReviewSetup from './ReviewSetup'

// 降落页探针：把导航结果（pathname + search + 路径参数）渲染成文本，作为导航断言点
function Probe() {
  const loc = useLocation()
  const params = useParams()
  return (
    <div data-testid="probe">
      {loc.pathname}
      {loc.search}|{params.dictId ?? params.bookId ?? ''}
    </div>
  )
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/review/setup/:bookId" element={<ReviewSetup />} />
        <Route path="/dict/:dictId" element={<Probe />} />
        <Route path="/review/quiz/:bookId" element={<Probe />} />
        <Route path="/word" element={<div>word-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

function words(n) {
  return Array.from({ length: n }, (_, i) => ({ name: `w${i}`, trans: ['x'] }))
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getDueReviewCount.mockReturnValue(0)
})

describe('ReviewSetup · 词书统计', () => {
  it('加载词书后显示总词数与章数（totalChapters 缺省回退 chapters.length）', async () => {
    mocks.loadDictionary.mockResolvedValue({
      name: '复习计划',
      chapters: [
        { id: 0, words: words(15) },
        { id: 1, words: words(15) },
      ],
    })
    renderAt('/review/setup/review')

    expect(await screen.findByText('共 30 个单词 · 2 章')).toBeTruthy()
    expect(screen.getByText('复习计划')).toBeTruthy()
    expect(screen.getByText('打字复习')).toBeTruthy()
    expect(screen.getByText('选择题复习')).toBeTruthy()
  })

  it('review 词本有到期词 → 显示「今日需复习 N 词」；非 review 词本不显示', async () => {
    mocks.getDueReviewCount.mockReturnValue(5)
    mocks.loadDictionary.mockResolvedValue({
      name: '复习计划',
      chapters: [{ id: 0, words: words(10) }],
    })
    const { unmount } = renderAt('/review/setup/review')
    expect(await screen.findByText('今日需复习 5 词')).toBeTruthy()
    unmount()

    // 同样的到期数，error-book 词本按 0 处理
    mocks.loadDictionary.mockResolvedValue({
      name: '错题本',
      chapters: [{ id: 0, words: words(10) }],
    })
    renderAt('/review/setup/error-book')
    await screen.findByText('共 10 个单词 · 1 章')
    expect(screen.queryByText(/今日需复习/)).toBeNull()
  })

  it('loadDictionary 返回 null → 无统计行，模式卡片仍渲染（不崩溃）', async () => {
    mocks.loadDictionary.mockResolvedValue(null)
    renderAt('/review/setup/review')

    await waitFor(() => expect(mocks.loadDictionary).toHaveBeenCalled())
    expect(screen.queryByText(/个单词/)).toBeNull()
    expect(screen.getByText('打字复习')).toBeTruthy()
  })
})

describe('ReviewSetup · 空词本与导航', () => {
  it('词书为空 → 空状态文案 + 去练习跳转 /word', async () => {
    mocks.loadDictionary.mockResolvedValue({
      name: '复习计划',
      chapters: [{ id: 0, words: [] }],
    })
    renderAt('/review/setup/review')

    expect(await screen.findByText('开始练习后单词会自动加入复习计划')).toBeTruthy()
    expect(screen.queryByText('打字复习')).toBeNull()

    fireEvent.click(screen.getByText('去练习'))
    expect(await screen.findByText('word-page')).toBeTruthy()
  })

  it('打字复习 → /dict/:bookId', async () => {
    mocks.loadDictionary.mockResolvedValue({
      name: '错题本',
      chapters: [{ id: 0, words: words(4) }],
    })
    renderAt('/review/setup/error-book')
    await screen.findByText('共 4 个单词 · 1 章')

    fireEvent.click(screen.getByText('打字复习'))
    expect((await screen.findByTestId('probe')).textContent).toBe('/dict/error-book|error-book')
  })

  it('展开选择题 → 三个题型齐全，英译中跳转 /review/quiz/:bookId?type=en2cn', async () => {
    mocks.loadDictionary.mockResolvedValue({
      name: '错题本',
      chapters: [{ id: 0, words: words(4) }],
    })
    renderAt('/review/setup/error-book')
    await screen.findByText('共 4 个单词 · 1 章')

    fireEvent.click(screen.getByText('选择题复习'))
    expect(screen.getByText('英译中')).toBeTruthy()
    expect(screen.getByText('中译英')).toBeTruthy()
    expect(screen.getByText('听力题')).toBeTruthy()

    fireEvent.click(screen.getByText('英译中'))
    expect((await screen.findByTestId('probe')).textContent).toBe(
      '/review/quiz/error-book?type=en2cn|error-book'
    )
  })
})
