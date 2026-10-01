// @vitest-environment jsdom
// ChapterSelect 章节选择页测试：章节网格与进度标记（本地/服务端进度按章取 max 合并）、
// 体验账号前 5 章截断、加载失败/格式错误/空章节的错误态、重置进度确认链。
// loadDictionary/fetchProgress/localProgress/meta/audio 全 mock；useAuth 用 hoisted 闭包注入。
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  loadDictionary: vi.fn(),
  getCached: vi.fn(),
  fetchProgress: vi.fn(),
  resetProgress: vi.fn(),
  getLocalProgress: vi.fn(),
  clearLocalProgress: vi.fn(),
  user: null,
}))

vi.mock('../utils/loadDictionary.js', () => ({
  loadDictionary: mocks.loadDictionary,
  getCached: mocks.getCached,
}))
vi.mock('../dictionaries/meta.js', () => ({
  getMeta: vi.fn(() => ({ name: '测试词库', description: '测试描述' })),
}))
vi.mock('../utils/audioContext.js', () => ({ unlockAudio: vi.fn() }))
vi.mock('../lib/api.js', () => ({
  fetchProgress: mocks.fetchProgress,
  resetProgress: mocks.resetProgress,
}))
vi.mock('../utils/localProgress.js', () => ({
  getLocalProgress: mocks.getLocalProgress,
  clearLocalProgress: mocks.clearLocalProgress,
}))
vi.mock('../components/ChapterSkeleton.jsx', () => ({
  default: () => <div data-testid="chapter-skeleton" />,
}))
vi.mock('../contexts/AuthContext.jsx', () => ({ useAuth: () => ({ user: mocks.user }) }))

import ChapterSelect from './ChapterSelect'

function makeDict(chapterCount, wordsPerChapter = 4) {
  return {
    name: '测试词库',
    description: '测试描述',
    chapters: Array.from({ length: chapterCount }, (_, i) => ({
      id: i + 1,
      name: `第 ${i + 1} 章`,
      words: Array.from({ length: wordsPerChapter }, (_, j) => ({ name: `w${i}-${j}` })),
    })),
  }
}

function renderAt(path = '/dict/cet4') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dict/:dictId" element={<ChapterSelect />} />
      </Routes>
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  window.scrollTo = vi.fn()
  mocks.user = { id: 1, username: 'tester' }
  mocks.getCached.mockReturnValue(null)
  mocks.loadDictionary.mockResolvedValue(makeDict(2))
  mocks.fetchProgress.mockResolvedValue({ chapters: {} })
  mocks.getLocalProgress.mockReturnValue({})
  mocks.resetProgress.mockResolvedValue()
})

describe('ChapterSelect · 章节网格与进度', () => {
  it('渲染章节卡片：书级统计、每章进度、链接指向 /typing/:dictId/:chapterId', async () => {
    // 本地第 1 章 2 词 + 服务端第 1 章 4 词 → 按章合并后 4/4
    mocks.getLocalProgress.mockReturnValue({ 1: 2 })
    mocks.fetchProgress.mockResolvedValue({ chapters: { 1: 4 } })
    const { container } = renderAt()

    expect(await screen.findByText('共 2 章')).toBeTruthy()
    expect(screen.getByText('共 8 词')).toBeTruthy()
    expect(screen.getByText('已学 4 / 8 词')).toBeTruthy()
    expect(screen.getByText('50%')).toBeTruthy()
    // 第 1 章满进度 → 已完成标记；第 2 章零进度
    expect(screen.getByText('已完成')).toBeTruthy()
    expect(screen.getByText('100%')).toBeTruthy()
    expect(screen.getByText('0/4')).toBeTruthy()
    expect(container.querySelector('a[href="/typing/cet4/1"]')).toBeTruthy()
    expect(container.querySelector('a[href="/typing/cet4/2"]')).toBeTruthy()
  })

  it('服务端进度落后于本地时取较大值（离线进度不被服务端旧值抹掉）', async () => {
    mocks.getLocalProgress.mockReturnValue({ 1: 4 })
    mocks.fetchProgress.mockResolvedValue({ chapters: { 1: 2 } })
    renderAt()

    expect(await screen.findByText('已学 4 / 8 词')).toBeTruthy()
    expect(screen.getByText('已完成')).toBeTruthy()
  })

  it('fetchProgress 失败 → 静默降级，本地进度仍显示且不进错误态', async () => {
    mocks.getLocalProgress.mockReturnValue({ 1: 4 })
    mocks.fetchProgress.mockRejectedValue(new Error('offline'))
    renderAt()

    expect(await screen.findByText('已学 4 / 8 词')).toBeTruthy()
    expect(screen.getByText('已完成')).toBeTruthy()
  })

  it('体验账号只看到前 5 章（词数/章数同步截断）', async () => {
    mocks.user = { id: 2, username: 'trialer', isTrial: true }
    mocks.loadDictionary.mockResolvedValue(makeDict(7, 1))
    renderAt()

    expect(await screen.findByText('共 5 章')).toBeTruthy()
    expect(screen.getByText('共 5 词')).toBeTruthy()
    expect(screen.queryByText('第 6 章')).toBeNull()
    expect(screen.queryByText('第 7 章')).toBeNull()
  })
})

describe('ChapterSelect · 错误态与空数据', () => {
  it('加载失败 → 错误提示 + 返回首页按钮', async () => {
    mocks.loadDictionary.mockRejectedValue(new Error('network'))
    renderAt()

    expect(await screen.findByText('加载失败')).toBeTruthy()
    expect(screen.getByText('返回首页')).toBeTruthy()
  })

  it('chapters 字段非法 → 词库数据格式错误', async () => {
    mocks.loadDictionary.mockResolvedValue({ name: 'bad', chapters: 'not-array' })
    renderAt()

    expect(await screen.findByText('词库数据格式错误')).toBeTruthy()
  })

  it('章节数组为空 → 暂无章节数据', async () => {
    mocks.loadDictionary.mockResolvedValue({ name: 'empty', chapters: [] })
    renderAt()

    expect(await screen.findByText('暂无章节数据')).toBeTruthy()
  })
})

describe('ChapterSelect · 重置进度', () => {
  it('confirm 拒绝不动手；confirm 通过 → 服务端重置 + 本地清理 + 进度归零', async () => {
    mocks.getLocalProgress.mockReturnValue({ 1: 4 })
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderAt()
    expect(await screen.findByText('已学 4 / 8 词')).toBeTruthy()

    fireEvent.click(screen.getByText('重置进度'))
    expect(mocks.resetProgress).not.toHaveBeenCalled()
    expect(mocks.clearLocalProgress).not.toHaveBeenCalled()

    confirmSpy.mockReturnValue(true)
    fireEvent.click(screen.getByText('重置进度'))
    await waitFor(() => expect(mocks.resetProgress).toHaveBeenCalledWith('cet4'))
    expect(mocks.clearLocalProgress).toHaveBeenCalledWith('cet4')
    expect(await screen.findByText('已学 0 / 8 词')).toBeTruthy()
    // 书级 + 两章卡片共三处 0%
    expect(screen.getAllByText('0%').length).toBe(3)
  })

  it('服务端重置失败 → 本地不同步清理（同进退），toast 报错（回归：修复前本地被清、刷新后服务端旧进度复活）', async () => {
    mocks.getLocalProgress.mockReturnValue({ 1: 4 })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    mocks.resetProgress.mockRejectedValue(new Error('server down'))
    renderAt()
    expect(await screen.findByText('已学 4 / 8 词')).toBeTruthy()

    fireEvent.click(screen.getByText('重置进度'))
    await waitFor(() => expect(mocks.resetProgress).toHaveBeenCalledWith('cet4'))
    expect(mocks.clearLocalProgress).not.toHaveBeenCalled()
    // 进度维持原展示，不出现「已清零但服务端没清」的自相矛盾
    expect(screen.getByText('已学 4 / 8 词')).toBeTruthy()
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})
