// @vitest-environment jsdom
// MessageBubble：助手消息的 Markdown 渲染，以及旧版 Safari 的降级路径（AI 助手 2026-12 恢复时补）。
// 验证：
// - 支持正则后行断言的环境：GFM 表格渲染成 <table>
// - 不支持后行断言的环境（Safari ≤ 16.3）：不抛错，表格按纯文本降级渲染
//
// 背景：remark-gfm 依赖的 mdast-util-gfm-autolink-literal 在每次解析时构造带后行断言的正则；
// esbuild 降级不了这个语法，只能改写成运行时 new RegExp("...")，在旧版 Safari 上一执行就抛
// SyntaxError，且发生在渲染期，没有下层错误边界兜底。
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup } from '@testing-library/react'

const RealRegExp = globalThis.RegExp

// 模拟旧版 Safari：凡构造带后行断言的正则一律抛 SyntaxError。
// 用 Proxy 包住原生 RegExp 而不是换成子类——字面量创建的仍是原生实例，
// 库代码里的 instanceof RegExp / RegExp.prototype 调用照常工作，只有"构造后行断言"会失败。
function stubRegExpWithoutLookbehind() {
  const guard = (pattern) => {
    if (typeof pattern === 'string' && /\(\?<[=!]/.test(pattern)) {
      throw new SyntaxError('Invalid regular expression: invalid group specifier name')
    }
  }
  const Stub = new Proxy(RealRegExp, {
    construct(target, args, newTarget) {
      guard(args[0])
      return Reflect.construct(target, args, newTarget)
    },
    apply(target, thisArg, args) {
      guard(args[0])
      return Reflect.apply(target, thisArg, args)
    },
  })
  vi.stubGlobal('RegExp', Stub)
  // 自检：桩确实生效，否则"不抛错"的断言是空测
  expect(() => new Stub('(?<!x)y')).toThrow(SyntaxError)
  expect(new Stub('ab+c').test('abbc')).toBe(true)
}

const TABLE = '| 单词 | 释义 |\n| --- | --- |\n| abandon | 放弃 |'

async function renderAssistant(content) {
  vi.resetModules() // 让模块顶部的特性检测在当前（可能已被打桩的）环境下重新求值
  const { default: MessageBubble } = await import('./MessageBubble.jsx')
  const { container } = render(<MessageBubble msg={{ role: 'assistant', content }} />)
  return container
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MessageBubble', () => {
  it('支持后行断言的环境：GFM 表格渲染成表格，单元格内容保留', async () => {
    const container = await renderAssistant(TABLE)
    const table = container.querySelector('table')
    expect(table).toBeTruthy()
    expect(table.textContent).toContain('abandon')
    expect(table.textContent).toContain('放弃')
  })

  it('不支持后行断言的环境（Safari ≤ 16.3）：渲染不抛错，表格降级为纯文本', async () => {
    stubRegExpWithoutLookbehind()
    const container = await renderAssistant(TABLE)
    expect(container.querySelector('table')).toBeNull()
    // 内容不丢：仍以文本形式渲染出来
    expect(container.textContent).toContain('abandon')
    expect(container.textContent).toContain('放弃')
  })

  it('不支持后行断言的环境：普通 Markdown（加粗 / 列表 / 行内代码）照常渲染', async () => {
    stubRegExpWithoutLookbehind()
    const container = await renderAssistant('**重点**\n\n- 第一项 `code`')
    expect(container.querySelector('strong')?.textContent).toBe('重点')
    expect(container.querySelectorAll('li')).toHaveLength(1)
    expect(container.querySelector('code')?.textContent).toBe('code')
  })

  it('用户消息不走 Markdown，原样输出', async () => {
    const container = await renderAssistant(TABLE)
    const { default: MessageBubble } = await import('./MessageBubble.jsx')
    const user = render(<MessageBubble msg={{ role: 'user', content: '**不是加粗** | a |' }} />)
    expect(user.container.querySelector('table')).toBeNull()
    expect(user.container.querySelector('strong')).toBeNull()
    expect(user.container.textContent).toContain('**不是加粗** | a |')
    expect(container.querySelector('table')).toBeTruthy()
  })
})
