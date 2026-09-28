// @vitest-environment jsdom
// ResultModal 组件测试：完成弹窗的各模式标题/副标文案、剩余计数驱动的
// 「继续练习」按钮显隐、统计值渲染与回调触发。
// 注意：唯一调用方 Typing.jsx 在 isFinished 时挂载本组件（hasNextChapter 决定
// 「下一章」按钮显隐），这里直接按 props 驱动覆盖各模式矩阵。
import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, screen } from '@testing-library/react'
import ResultModal from './ResultModal'

const STATS = { time: 65, wpm: 42, correctCount: 198, accuracy: 0.956 }

function renderModal(overrides = {}) {
  const props = {
    stats: STATS,
    onRestart: vi.fn(),
    onGoHome: vi.fn(),
    ...overrides,
  }
  return { ...render(<ResultModal {...props} />), props }
}

// 词本/复习模式测试共用的「关闭下一章与回调透传」基线（回调由 renderModal 注入 vi.fn）
const BASE = { hasNextChapter: false, onNextChapter: undefined }

describe('章节模式（默认）', () => {
  it('标题「章节完成！」+ 四项统计值，「再来一次」与「返回首页」分别触发回调', () => {
    const { props } = renderModal({ ...BASE })
    expect(screen.getByText('章节完成！')).toBeTruthy()
    expect(screen.getByText('太棒了，继续加油')).toBeTruthy()
    expect(screen.getByText('65s')).toBeTruthy()
    expect(screen.getByText('42')).toBeTruthy()
    expect(screen.getByText('198')).toBeTruthy()
    expect(screen.getByText('96%')).toBeTruthy()

    fireEvent.click(screen.getByText('再来一次'))
    expect(props.onRestart).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByText('返回首页'))
    expect(props.onGoHome).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('下一章')).toBeNull()
  })

  it('hasNextChapter + onNextChapter：渲染「下一章」并触发回调', () => {
    const onNextChapter = vi.fn()
    renderModal({ ...BASE, hasNextChapter: true, onNextChapter })
    fireEvent.click(screen.getByText('下一章'))
    expect(onNextChapter).toHaveBeenCalledTimes(1)
  })
})

describe('词本模式矩阵（标题 / 剩余计数文案 / 继续按钮显隐）', () => {
  it('错题模式剩余 3：标题「错题复习完成」，还有 3 个错题待复习，按钮「继续错题练习」「返回词库」', () => {
    const { props } = renderModal({
      ...BASE,
      isErrorBookMode: true,
      remainingErrorCount: 3,
    })
    expect(screen.getByText('错题复习完成')).toBeTruthy()
    expect(screen.getByText('还有 3 个错题待复习')).toBeTruthy()
    fireEvent.click(screen.getByText('继续错题练习'))
    expect(props.onRestart).toHaveBeenCalledTimes(1)
    expect(screen.getByText('返回词库')).toBeTruthy()
  })

  it('错题模式剩余 0：「全部复习完毕」，继续按钮不渲染，返回按钮独占整行', () => {
    renderModal({ ...BASE, isErrorBookMode: true, remainingErrorCount: 0 })
    expect(screen.getByText('本次错题已全部复习完毕')).toBeTruthy()
    expect(screen.queryByText('继续错题练习')).toBeNull()
    const home = screen.getByText('返回词库').closest('button')
    expect(home.className).toContain('w-full')
  })

  it('阅读/语料/收藏词本模式：标题与剩余计数文案各自对应', () => {
    const { rerender } = renderModal({
      ...BASE,
      isReadingWordBookMode: true,
      remainingReadingCount: 2,
    })
    expect(screen.getByText('阅读词本练习完成')).toBeTruthy()
    expect(screen.getByText('还有 2 个词汇待练习')).toBeTruthy()
    expect(screen.getByText('继续阅读词本练习')).toBeTruthy()

    rerender(
      <ResultModal
        stats={STATS}
        onRestart={vi.fn()}
        isCorpusWordBookMode={true}
        remainingCorpusCount={0}
      />
    )
    expect(screen.getByText('语料词本练习完成')).toBeTruthy()
    expect(screen.getByText('本次语料词本已全部练习完毕')).toBeTruthy()
    expect(screen.queryByText('继续语料词本练习')).toBeNull()

    rerender(
      <ResultModal
        stats={STATS}
        onRestart={vi.fn()}
        isFavoriteWordBookMode={true}
        remainingFavoriteCount={5}
      />
    )
    expect(screen.getByText('收藏词本练习完成')).toBeTruthy()
    expect(screen.getByText('还有 5 个词汇待练习')).toBeTruthy()
    expect(screen.getByText('继续收藏词本练习')).toBeTruthy()
  })
})

describe('复习模式', () => {
  it('标题「复习完成」+ 完成文案，返回按钮为「返回词库」', () => {
    renderModal({ ...BASE, isReviewMode: true })
    expect(screen.getByText('复习完成')).toBeTruthy()
    expect(screen.getByText('本次复习已全部完成，继续保持！')).toBeTruthy()
    expect(screen.getByText('返回词库')).toBeTruthy()
    expect(screen.queryByText('返回首页')).toBeNull()
  })

  it('复习完成态渲染「再复习一次」并触发回调', () => {
    // ResultModal.jsx 继续按钮条件：非词本模式（普通章节/复习）恒真；词本模式需
    // 某项 remaining>0。复习模式重放的二次打分防护在 Typing.jsx（reviewScoredRef）
    const { props } = renderModal({ ...BASE, isReviewMode: true })
    fireEvent.click(screen.getByText('再复习一次'))
    expect(props.onRestart).toHaveBeenCalledTimes(1)
    expect(screen.getByText('返回词库')).toBeTruthy()
  })
})
