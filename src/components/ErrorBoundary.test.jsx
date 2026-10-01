// @vitest-environment jsdom
// 全局错误边界测试：正常子树直通、子组件渲染期抛错兜底 UI（页面出错了 + 错误详情）、
// reportClientError 以 'react' 类型上报、错误信息出现在可展开详情里。
// reportError 上报 mock；console.error 静音（componentDidCatch 故意打日志）。
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const mocks = vi.hoisted(() => ({ reportClientError: vi.fn() }))
vi.mock('../utils/reportError', () => ({ reportClientError: mocks.reportClientError }))

import ErrorBoundary from './ErrorBoundary'

function Bomb({ message = '炸了：渲染期错误' }) {
  throw new Error(message)
}

let consoleErrorSpy

beforeEach(() => {
  vi.clearAllMocks()
  consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  consoleErrorSpy.mockRestore()
})

describe('ErrorBoundary · 正常路径', () => {
  it('无错误时子树原样直通', () => {
    render(
      <ErrorBoundary>
        <div>正常内容</div>
      </ErrorBoundary>
    )

    expect(screen.getByText('正常内容')).toBeTruthy()
    expect(screen.queryByText('页面出错了')).toBeNull()
  })
})

describe('ErrorBoundary · 子组件抛错', () => {
  it('渲染期抛错不炸整树：显示兜底 UI（标题/提示/刷新按钮/错误详情入口）', () => {
    // 未捕获的渲染错误若逃逸会让 render 本身 reject —— 测试同步通过即证明被边界接住
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    )

    expect(screen.getByText('页面出错了')).toBeTruthy()
    expect(screen.getByText('可能是版本更新导致的缓存问题，刷新通常可以恢复。')).toBeTruthy()
    expect(screen.getByRole('button', { name: '刷新页面' })).toBeTruthy()
    expect(screen.getByText('错误详情（可截图反馈给开发者）')).toBeTruthy()
  })

  it('错误 message 出现在详情里，componentDidCatch 以 react 类型上报', () => {
    render(
      <ErrorBoundary>
        <Bomb message="TypeError: Cannot read properties of undefined" />
      </ErrorBoundary>
    )

    expect(screen.getByText(/Cannot read properties of undefined/)).toBeTruthy()

    expect(mocks.reportClientError).toHaveBeenCalledTimes(1)
    const [type, error] = mocks.reportClientError.mock.calls[0]
    expect(type).toBe('react')
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe('TypeError: Cannot read properties of undefined')
  })

  it('兜底 UI 内交互仍可用（展开错误详情）', () => {
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    )

    fireEvent.click(screen.getByText('错误详情（可截图反馈给开发者）'))
    expect(screen.getByText(/炸了：渲染期错误/)).toBeTruthy()
  })
})
