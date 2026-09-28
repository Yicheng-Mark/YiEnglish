// @vitest-environment jsdom
// WordPopup 组件测试：取词弹窗的词条渲染、定位换算（下方优先/上方翻转）、
// TTS 发音、加入词本动作与三类关闭路径（X / 点击外部 / 滚动）。
// wordAudio 走 Web Audio / speechSynthesis 真实链路，与本组件逻辑无关，mock 掉只断言调用。
// jsdom 默认视口 1024x768、offsetHeight=0：弹窗宽度取 min(360, 1024-32)=360。
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, fireEvent, screen } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  playWordTTS: vi.fn(),
}))

vi.mock('../utils/wordAudio.js', () => ({
  playWordTTS: mocks.playWordTTS,
}))

import WordPopup from './WordPopup'

const WORD = {
  name: 'exercise',
  usphone: 'ˈeksərsaɪz',
  ukphone: 'ˈeksəsaɪz',
  trans: '[n] 锻炼; [v] 练习',
}

// 单词矩形在视口中部：下方空间充足，弹窗应落在 rect.bottom + gap(12)
const RECT_BELOW = { top: 100, bottom: 120, left: 500, width: 60 }

function renderPopup(overrides = {}) {
  const props = {
    wordData: WORD,
    rect: RECT_BELOW,
    isSaved: false,
    onSave: vi.fn(),
    onRemove: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  }
  return { ...render(<WordPopup {...props} />), props }
}

beforeEach(() => {
  mocks.playWordTTS.mockReset()
})

describe('词条渲染', () => {
  it('渲染词名、美/英音标与逐条释义（[词性] 含义 字符串格式解析）', () => {
    const { container } = renderPopup()
    expect(screen.getByText('exercise')).toBeTruthy()
    expect(screen.getByText('美')).toBeTruthy()
    expect(screen.getByText('英')).toBeTruthy()
    expect(container.textContent).toContain('/ˈeksərsaɪz/')
    expect(container.textContent).toContain('/ˈeksəsaɪz/')
    // 两条释义各带词性标签
    expect(screen.getByText('n')).toBeTruthy()
    expect(screen.getByText('v')).toBeTruthy()
    expect(screen.getByText('锻炼')).toBeTruthy()
    expect(screen.getByText('练习')).toBeTruthy()
  })

  it('数组格式释义逐条渲染；无释义时显示「暂无释义」', () => {
    const { rerender } = renderPopup({
      wordData: { name: 'test', trans: ['[n] 测试', '[v] 检验'] },
    })
    expect(screen.getByText('测试')).toBeTruthy()
    expect(screen.getByText('检验')).toBeTruthy()

    rerender(
      <WordPopup
        wordData={{ name: 'blank', trans: '' }}
        rect={RECT_BELOW}
        isSaved={false}
        onSave={vi.fn()}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />
    )
    expect(screen.getByText('暂无释义')).toBeTruthy()
  })

  it('wordData 或 rect 缺失时不渲染任何内容', () => {
    const { container } = renderPopup({ wordData: null })
    expect(container.innerHTML).toBe('')
  })
})

describe('定位换算', () => {
  it('下方空间充足：弹窗落在单词正下方（top = rect.bottom + 12），水平居中于单词', () => {
    const { container } = renderPopup()
    const popup = container.querySelector('.reading-word-popup')
    // jsdom offsetHeight=0 → useLayoutEffect 修正后 top = 120 + 12
    expect(popup.style.top).toBe('132px')
    // left = 500 + 60/2 - 360/2 = 350
    expect(popup.style.left).toBe('350px')
    expect(popup.style.width).toBe('360px')
  })

  it('下方空间不足（会压到 768-16-64 视口下界）：翻转到单词上方 top = rect.top - 12', () => {
    const { container } = renderPopup({
      rect: { top: 680, bottom: 700, left: 100, width: 40 },
    })
    const popup = container.querySelector('.reading-word-popup')
    expect(popup.style.top).toBe('668px')
  })
})

describe('交互动作', () => {
  it('点击美/英音标发音：playWordTTS(词名)', () => {
    renderPopup()
    const usBtn = screen.getByText('美').closest('button')
    fireEvent.click(usBtn)
    expect(mocks.playWordTTS).toHaveBeenCalledWith('exercise')

    const ukBtn = screen.getByText('英').closest('button')
    fireEvent.click(ukBtn)
    expect(mocks.playWordTTS).toHaveBeenCalledTimes(2)
  })

  it('未收藏：显示「加入阅读词本」点击调 onSave；已收藏：显示「已加入xx」点击调 onRemove', () => {
    const { props, rerender } = renderPopup()
    fireEvent.click(screen.getByText('加入阅读词本'))
    expect(props.onSave).toHaveBeenCalledTimes(1)
    expect(props.onRemove).not.toHaveBeenCalled()

    rerender(<WordPopup {...props} isSaved={true} wordBookLabel="收藏词本" />)
    fireEvent.click(screen.getByText('已加入收藏词本'))
    expect(props.onRemove).toHaveBeenCalledTimes(1)
  })

  it('关闭路径：点 X 关闭；弹窗内 mousedown 不关闭；点击弹窗外与 window 滚动均关闭', () => {
    const { container, props } = renderPopup()
    const popup = container.querySelector('.reading-word-popup')

    // 弹窗自身 mousedown 不触发关闭
    fireEvent.mouseDown(popup)
    expect(props.onClose).not.toHaveBeenCalled()

    // 弹窗外 mousedown 关闭
    fireEvent.mouseDown(document.body)
    expect(props.onClose).toHaveBeenCalledTimes(1)

    // window 滚动（阅读页场景，scrollY 未变）关闭
    window.dispatchEvent(new Event('scroll'))
    expect(props.onClose).toHaveBeenCalledTimes(2)

    // X 按钮关闭（header 里第一个 button）
    fireEvent.click(popup.querySelector('button'))
    expect(props.onClose).toHaveBeenCalledTimes(3)
  })
})
