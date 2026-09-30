// @vitest-environment jsdom
// useQuiz 状态机回归测试。纯出题逻辑在 useQuiz.test.js 覆盖；这里聚焦
// 答题、移词和自动推进之间的状态一致性。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import useQuiz from './useQuiz.js'

const WORDS = [
  { name: 'apple', trans: ['[n] 苹果'] },
  { name: 'banana', trans: ['[n] 香蕉'] },
]
const QUESTION_TYPES = ['en2cn']

function renderQuiz() {
  return renderHook(
    ({ words }) =>
      useQuiz(words, {
        questionTypes: QUESTION_TYPES,
        questionsPerSession: 2,
      }),
    { initialProps: { words: WORDS } }
  )
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('useQuiz · 移除当前词', () => {
  it('答对后移词、随后到达的 words 与预期一致（同名不同对象引用）时仍跳过重出题', () => {
    const { result, rerender } = renderQuiz()
    const removedName = result.current.currentQuestion.stem.name

    act(() => {
      result.current.handleAnswer(result.current.currentQuestion.correctIndex)
    })
    act(() => {
      result.current.removeWord(removedName)
    })

    // 家长组件（如词本 util 内存缓存重建）常以新对象引用传递同一批词：
    // 按 name 逐项比对应当命中跳过，题目保留为已过滤集合
    const sameNamesNewObjects = WORDS.map((w) => ({ ...w, trans: [...w.trans] })).filter(
      (w) => w.name !== removedName
    )
    act(() => {
      rerender({ words: sameNamesNewObjects })
    })
    expect(result.current.totalQuestions).toBe(1)
    expect(result.current.currentIndex).toBe(0)
    expect(result.current.score).toBe(0) // removeWord 已回退
  })

  it('移词置位与预期 words 到达之间混入无关 words 变更（登录 sync 覆盖/词本切换）时，不再盲吞合法重出题', () => {
    const { result, rerender } = renderQuiz()
    const removedName = result.current.currentQuestion.stem.name

    act(() => {
      result.current.handleAnswer(result.current.currentQuestion.correctIndex)
    })
    expect(result.current.score).toBe(1)

    act(() => {
      result.current.removeWord(removedName)
    })
    // removeWord 置位预期的 words 是「原词表减一」；但先到达的是一次无关覆盖
    // （如登录 sync 覆盖式下拉另一词表）。旧布尔 flag 会盲吞这次变化并保留
    // 旧题集；修复后识别为非预期变更，照常按新 words 重出题
    const otherBook = [
      { name: 'ocean', trans: ['[n] 海洋'] },
      { name: 'market', trans: ['[n] 市场'] },
    ]
    act(() => {
      rerender({ words: otherBook })
    })

    expect(result.current.totalQuestions).toBe(2) // questionsPerSession=2，按新词表重出
    expect(result.current.currentIndex).toBe(0)
    expect(result.current.score).toBe(0)
    expect(['ocean', 'market']).toContain(result.current.currentQuestion.stem.name)
    expect(result.current.isFinished).toBe(false)
  })

  it('移词置位后 words 被清空（切换到空词本）时走空态重置而非跳过', () => {
    const { result, rerender } = renderQuiz()
    const removedName = result.current.currentQuestion.stem.name

    act(() => {
      result.current.removeWord(removedName)
    })
    act(() => {
      rerender({ words: [] })
    })

    expect(result.current.totalQuestions).toBe(0)
    expect(result.current.currentQuestion).toBeNull()
    expect(result.current.score).toBe(0)
  })

  it('答对后、自动推进前移词时同步回退分数，正确率不会超过 100%', () => {
    const { result, rerender } = renderQuiz()
    const removedName = result.current.currentQuestion.stem.name

    act(() => {
      result.current.handleAnswer(result.current.currentQuestion.correctIndex)
    })
    expect(result.current.score).toBe(1)
    expect(result.current.isCorrect).toBe(true)

    act(() => {
      result.current.removeWord(removedName)
    })
    expect(result.current.totalQuestions).toBe(1)
    expect(result.current.score).toBe(0)

    // 模拟页面随后从词本状态中删除该词；hook 应保留已经过滤后的题目。
    act(() => {
      rerender({ words: WORDS.filter((word) => word.name !== removedName) })
    })
    expect(result.current.totalQuestions).toBe(1)

    act(() => {
      result.current.handleAnswer(result.current.currentQuestion.correctIndex)
    })
    act(() => {
      vi.advanceTimersByTime(1200)
    })

    expect(result.current.isFinished).toBe(true)
    expect(result.current.score).toBe(1)
    expect(result.current.score).toBeLessThanOrEqual(result.current.totalQuestions)
  })

  it('答错后移除当前词不会误减已有分数', () => {
    const { result } = renderQuiz()
    const question = result.current.currentQuestion
    const wrongIndex = question.options.findIndex((option) => !option.isCorrect)

    act(() => {
      result.current.handleAnswer(wrongIndex)
    })
    expect(result.current.score).toBe(0)

    act(() => {
      result.current.removeWord(question.stem.name)
    })

    expect(result.current.totalQuestions).toBe(1)
    expect(result.current.score).toBe(0)
  })
})
