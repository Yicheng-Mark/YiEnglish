// @vitest-environment jsdom
// 体验码页测试：主结构渲染（标题/输入框/登录注册链接）、空码校验、
// redeemDemoCode 透传与成功跳转 /demo/home、失败 toast、pending 期按钮 loading。
// useAuth（redeemDemoCode）、sonner、AuthFooter 全 mock（模式同 Recover.test.jsx）。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  redeemDemoCode: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}))
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ redeemDemoCode: mocks.redeemDemoCode }),
}))
vi.mock('../components/AuthFooter', () => ({ default: () => <div>auth-footer</div> }))

import Demo from './Demo'

function renderDemo() {
  return render(
    <MemoryRouter initialEntries={['/demo']}>
      <Routes>
        <Route path="/demo" element={<Demo />} />
        <Route path="/demo/home" element={<div>demo-home-page</div>} />
        <Route path="/login" element={<div>login-page</div>} />
        <Route path="/register" element={<div>register-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: '开始体验' }))

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Demo · 主结构渲染', () => {
  it('标题、体验码输入框、开始体验按钮与登录/注册链接齐备', () => {
    renderDemo()

    expect(screen.getByText('Yi English')).toBeTruthy()
    expect(screen.getByRole('heading', { name: '体验' })).toBeTruthy()
    expect(screen.getByText('输入体验码，免费试用 1 小时')).toBeTruthy()
    expect(screen.getByPlaceholderText('体验码')).toBeTruthy()
    expect(screen.getByRole('link', { name: '登录' }).getAttribute('href')).toBe('/login')
    expect(screen.getByRole('link', { name: '注册' }).getAttribute('href')).toBe('/register')
  })
})

describe('Demo · 提交流程', () => {
  it('空码提交 → toast 提示且不调 redeemDemoCode', () => {
    renderDemo()

    submit()

    expect(mocks.toastError).toHaveBeenCalledWith('请输入体验码')
    expect(mocks.redeemDemoCode).not.toHaveBeenCalled()
  })

  it('兑换成功 → 体验码 trim 透传，toast 欢迎语并跳转 /demo/home', async () => {
    mocks.redeemDemoCode.mockResolvedValue({})
    renderDemo()

    fireEvent.change(screen.getByPlaceholderText('体验码'), { target: { value: ' demo123 ' } })
    submit()

    await waitFor(() => expect(mocks.redeemDemoCode).toHaveBeenCalledWith('demo123'))
    expect(mocks.toastSuccess).toHaveBeenCalledWith('欢迎使用 Yi English！')
    expect(await screen.findByText('demo-home-page')).toBeTruthy()
  })

  it('兑换失败 → toast 错误信息，停留本页', async () => {
    mocks.redeemDemoCode.mockRejectedValue(new Error('体验码无效'))
    renderDemo()

    fireEvent.change(screen.getByPlaceholderText('体验码'), { target: { value: 'bad-code' } })
    submit()

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('体验码无效'))
    expect(screen.getByRole('button', { name: '开始体验' })).toBeTruthy()
    expect(screen.queryByText('demo-home-page')).toBeNull()
  })

  it('请求 pending → 按钮转「验证中...」并禁用，结束后恢复', async () => {
    let resolveRedeem
    mocks.redeemDemoCode.mockImplementation(() => new Promise((r) => (resolveRedeem = r)))
    renderDemo()

    fireEvent.change(screen.getByPlaceholderText('体验码'), { target: { value: 'demo123' } })
    submit()

    const pending = screen.getByRole('button', { name: '验证中...' })
    expect(pending.disabled).toBe(true)

    await act(async () => {
      resolveRedeem({})
    })
    expect(await screen.findByText('demo-home-page')).toBeTruthy()
  })
})
