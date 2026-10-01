// @vitest-environment jsdom
// 单词显示组件测试：逐字符渲染与三态着色（已对/已错/未输入）、
// 打错时容器抖动动画、连字符规范化为空格（与打字比对一致）、
// hideEnglish 英文遮挡（未输入字母显示灰色方块，已打字母照常显示）。
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import WordDisplay from './WordDisplay'

function renderWord(props) {
  return render(
    <WordDisplay
      word={{ name: 'hello' }}
      currentInput=""
      isWrong={false}
      hideEnglish={false}
      {...props}
    />
  )
}

// 逐字符 span：className 挂在字符 span 上
function charSpans() {
  return screen
    .getByText('h')
    .closest('div') // 外层字体容器
    .querySelectorAll('span')
}

describe('WordDisplay · 逐字符渲染与着色', () => {
  it('无输入：全部字符渲染为未输入灰色', () => {
    renderWord()
    const spans = charSpans()

    expect(spans).toHaveLength(5)
    expect([...spans].map((s) => s.textContent).join('')).toBe('hello')
    for (const s of spans) {
      expect(s.className).toContain('text-gray-300')
      expect(s.className).not.toContain('text-primary')
    }
  })

  it('输入前缀正确：已输入字符 primary，当前待输字符浅灰', () => {
    renderWord({ currentInput: 'he' })
    const spans = charSpans()

    expect(spans[0].className).toContain('text-primary')
    expect(spans[1].className).toContain('text-primary')
    // 未触及的后续字符不是 primary
    expect(spans[2].className).not.toContain('text-primary')
  })

  it('输错：错误字符红色、容器加抖动动画', () => {
    const { container } = renderWord({ currentInput: 'hx', isWrong: true })
    const spans = charSpans()

    expect(spans[1].className).toContain('text-red-500')
    expect(container.firstChild.className).toContain('animate-shake')
  })

  it('对错共存：h 对 primary、x 错 red，后续未输灰', () => {
    renderWord({ currentInput: 'hxl' })
    const spans = charSpans()

    expect(spans[0].className).toContain('text-primary')
    expect(spans[1].className).toContain('text-red-500')
    expect(spans[2].className).toContain('text-primary') // 第 3 位 l 恰好输对
  })
})

describe('WordDisplay · 连字符规范化', () => {
  it('e-mail 显示为 e mail（与打字比对口径一致）', () => {
    const { container } = render(
      <WordDisplay word={{ name: 'e-mail' }} currentInput="" isWrong={false} hideEnglish={false} />
    )

    const chars = [...container.querySelectorAll('span')].map((s) => s.textContent).join('')
    expect(chars).toBe('e mail')
  })
})

describe('WordDisplay · 英文遮挡（hideEnglish）', () => {
  it('未输入字母显示占位方块，已打对字母照常显示', () => {
    const { container } = render(
      <WordDisplay word={{ name: 'hello' }} currentInput="he" isWrong={false} hideEnglish={true} />
    )

    // 已打对的 h/e 是可见文本 span；未打的 l/l/o 是无文本的方块占位
    expect(container.textContent).toBe('he')
    const blocks = [...container.querySelectorAll('span')].filter(
      (s) => s.textContent === '' && s.style.width
    )
    expect(blocks).toHaveLength(3)
  })

  it('遮挡模式下打错的位显示目标字母并标红（组件展示的是目标词字符）', () => {
    const { container } = render(
      <WordDisplay word={{ name: 'hello' }} currentInput="hx" isWrong={false} hideEnglish={true} />
    )

    // h 输对、第二位输错（x≠e）：错位展示目标字母 e（红色纠错提示），未输位仍遮挡
    expect(container.textContent).toBe('he')
    const spans = [...container.querySelectorAll('span')].filter((s) => s.textContent)
    expect(spans[1].textContent).toBe('e')
    expect(spans[1].className).toContain('text-red-500')
  })
})
