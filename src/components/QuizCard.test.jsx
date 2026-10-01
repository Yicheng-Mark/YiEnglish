// @vitest-environment jsdom
// 测验题卡测试。null 契约是头等断言：question 为 null 时 QuizCard 返回 null
// （渲染输出为空，不渲染任何占位元素）——ReviewQuiz 集成测试曾因 stub 多渲染
// 占位元素在异步过渡帧引发 flake（2026-09-28 部署失败教训），本组件必须保持
// 「null 进 → 空输出」契约。另覆盖：三种题型题干、选项点击回调、答题后禁用与
// 对错着色、listening 自动/手动发音。wordAudio mock 掉（真实链路走有道/语音合成）。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  playWordTTS: vi.fn(() => vi.fn()), // 返回 stop()，切题/卸载时被调用
}))
vi.mock('../utils/wordAudio.js', () => ({ playWordTTS: mocks.playWordTTS }))
// jsdom 带 ontouchstart + 768 短边，真实 useIsMobile 判定为移动端——listening
// 自动播放是桌面端行为，mock 成桌面端使断言确定
vi.mock('../hooks/useIsMobile.js', () => ({ default: () => false }))

import QuizCard from './QuizCard'

const EN2CN = {
  type: 'en2cn',
  stem: { name: 'anchor', usphone: 'ˈæŋkər', trans: ['[n] 锚'] },
  options: [{ label: '锚' }, { label: '海洋' }, { label: '船长' }, { label: '港口' }],
  correctIndex: 0,
}

const CN2EN = {
  type: 'cn2en',
  stem: { name: 'ocean', trans: ['[n] 海洋', '[n] 大海'] },
  options: [{ label: 'ocean' }, { label: 'anchor' }],
  correctIndex: 0,
}

const LISTENING = {
  type: 'listening',
  stem: { name: 'harbor' },
  options: [{ label: '港口' }, { label: '机场' }],
  correctIndex: 0,
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('QuizCard · null 契约（过渡帧 flake 防线）', () => {
  it('question 为 null → 返回 null，不渲染任何占位元素', () => {
    const { container } = render(<QuizCard question={null} onAnswer={() => {}} />)
    expect(container.firstChild).toBeNull()
    expect(container.textContent).toBe('')
  })
})

describe('QuizCard · 题干渲染', () => {
  it('en2cn：词名 + 音标 + ABCD 四个选项', () => {
    render(<QuizCard question={EN2CN} onAnswer={() => {}} selectedOption={null} />)

    expect(screen.getByText('anchor')).toBeTruthy()
    expect(screen.getByText('/ˈæŋkər/')).toBeTruthy()
    for (const letter of ['A.', 'B.', 'C.', 'D.']) {
      expect(screen.getByText(letter)).toBeTruthy()
    }
    expect(screen.getByText('锚')).toBeTruthy()
  })

  it('cn2en：中文释义数组以「; 」拼接 + 选择提示', () => {
    render(<QuizCard question={CN2EN} onAnswer={() => {}} selectedOption={null} />)

    expect(screen.getByText('[n] 海洋; [n] 大海')).toBeTruthy()
    expect(screen.getByText('请选择对应的英文单词')).toBeTruthy()
  })

  it('listening：播放发音按钮 + 提示，桌面端挂载即自动播一次', () => {
    render(<QuizCard question={LISTENING} onAnswer={() => {}} selectedOption={null} />)

    expect(screen.getByRole('button', { name: /播放发音/ })).toBeTruthy()
    expect(screen.getByText('听发音，选择正确释义')).toBeTruthy()
    expect(mocks.playWordTTS).toHaveBeenCalledWith('harbor')
  })
})

describe('QuizCard · 作答交互', () => {
  it('未作答（selectedOption=null）点选项 → onAnswer(选项下标)', () => {
    const onAnswer = vi.fn()
    render(<QuizCard question={EN2CN} onAnswer={onAnswer} selectedOption={null} />)

    fireEvent.click(screen.getByText('海洋'))
    expect(onAnswer).toHaveBeenCalledWith(1)
  })

  it('selectedOption 非空 → 选项全部禁用，正确项绿色、错选红色', () => {
    render(<QuizCard question={EN2CN} onAnswer={() => {}} selectedOption={1} isCorrect={false} />)

    const buttons = screen.getAllByRole('button').filter((b) => b.textContent.match(/^[ABCD]\./))
    expect(buttons).toHaveLength(4)
    for (const b of buttons) expect(b.disabled).toBe(true)

    // correctIndex=0 绿色；selected=1 且答错红色
    expect(buttons[0].className).toContain('border-emerald-500')
    expect(buttons[1].className).toContain('border-red-500')
  })

  it('listening 手动点击播放按钮 → 再次调 playWordTTS', () => {
    render(<QuizCard question={LISTENING} onAnswer={() => {}} selectedOption={null} />)
    mocks.playWordTTS.mockClear() // 排除挂载自动播

    fireEvent.click(screen.getByRole('button', { name: /播放发音/ }))
    expect(mocks.playWordTTS).toHaveBeenCalledWith('harbor')
  })
})
