// @vitest-environment jsdom
// 登录页测试：空表单校验、login 透传（trim 用户名/密码/条件 TOTP 码）、
// 成功后按 location.state.from 回跳（缺省回首页）、失败 toast、
// 管理员两步验证（TOTP_REQUIRED/TOTP_INVALID → 动态验证码输入框条件出现/清空）。
// useAuth（login）、sonner toast、AuthFooter 全 mock（模式同 Recover.test.jsx）。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}))
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ login: mocks.login }),
}))
vi.mock('../components/AuthFooter', () => ({ default: () => <div>auth-footer</div> }))

import Login from './Login'

function renderLogin({ from } = {}) {
  const state = from ? { state: { from: { pathname: from } } } : undefined
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/login', ...state }]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<div>home-page</div>} />
        <Route path="/typing/junior/0" element={<div>typing-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

function fillAndSubmit(username, password, totp) {
  if (username !== undefined) {
    fireEvent.change(screen.getByPlaceholderText('用户名'), { target: { value: username } })
  }
  if (password !== undefined) {
    fireEvent.change(screen.getByPlaceholderText('密码'), { target: { value: password } })
  }
  if (totp !== undefined) {
    fireEvent.change(screen.getByPlaceholderText('动态验证码（6 位）'), {
      target: { value: totp },
    })
  }
  fireEvent.click(screen.getByRole('button', { name: '登录' }))
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Login · 表单校验', () => {
  it('用户名或密码为空 → toast 提示且不调 login', () => {
    renderLogin()

    fillAndSubmit('', 'pass1234')
    expect(mocks.toastError).toHaveBeenCalledWith('请输入用户名和密码')

    fillAndSubmit('zyc', '')
    expect(mocks.toastError).toHaveBeenCalledTimes(2)
    expect(mocks.login).not.toHaveBeenCalled()
  })
})

describe('Login · 提交与跳转', () => {
  it('登录成功 → 用户名 trim 后透传 login，回跳来源页', async () => {
    mocks.login.mockResolvedValue({})
    renderLogin({ from: '/typing/junior/0' })

    fillAndSubmit(' zyc ', 'pass1234')

    await waitFor(() => expect(mocks.login).toHaveBeenCalledWith('zyc', 'pass1234', undefined))
    expect(await screen.findByText('typing-page')).toBeTruthy()
  })

  it('无来源 state → 成功后回首页；按钮 loading 文案期间禁用', async () => {
    let resolveLogin
    mocks.login.mockImplementation(() => new Promise((r) => (resolveLogin = r)))
    renderLogin()

    fillAndSubmit('zyc', 'pass1234')
    expect(screen.getByRole('button', { name: '登录中...' }).disabled).toBe(true)

    await actResolve(resolveLogin)
    expect(await screen.findByText('home-page')).toBeTruthy()
  })

  it('登录失败 → toast 错误信息，停留登录页', async () => {
    mocks.login.mockRejectedValue(new Error('用户名或密码错误'))
    renderLogin()

    fillAndSubmit('zyc', 'wrongpass1')

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('用户名或密码错误'))
    expect(screen.getByRole('button', { name: '登录' })).toBeTruthy()
    expect(screen.queryByText('home-page')).toBeNull()
  })
})

describe('Login · 管理员两步验证（TOTP）', () => {
  it('默认不渲染验证码输入框；TOTP_REQUIRED → 出现；填码重发携带第 3 参', async () => {
    expect.hasAssertions()
    const totpError = Object.assign(new Error('需要两步验证'), { code: 'TOTP_REQUIRED' })
    mocks.login.mockRejectedValueOnce(totpError).mockResolvedValueOnce({})
    renderLogin()

    expect(screen.queryByPlaceholderText('动态验证码（6 位）')).toBeNull()

    fillAndSubmit('admin', 'pass1234')
    await waitFor(() => expect(screen.getByPlaceholderText('动态验证码（6 位）')).toBeTruthy())

    fillAndSubmit(undefined, undefined, '123456')
    await waitFor(() => expect(mocks.login).toHaveBeenLastCalledWith('admin', 'pass1234', '123456'))
    expect(await screen.findByText('home-page')).toBeTruthy()
  })

  it('验证码输入滤除非数字；TOTP_INVALID → 已填码被清空', async () => {
    const invalid = Object.assign(new Error('验证码错误'), { code: 'TOTP_INVALID' })
    mocks.login.mockRejectedValueOnce(
      Object.assign(new Error('需要两步验证'), { code: 'TOTP_REQUIRED' })
    )
    mocks.login.mockRejectedValueOnce(invalid)
    renderLogin()

    fillAndSubmit('admin', 'pass1234')
    await waitFor(() => expect(screen.getByPlaceholderText('动态验证码（6 位）')).toBeTruthy())

    fireEvent.change(screen.getByPlaceholderText('动态验证码（6 位）'), {
      target: { value: '12a456b' },
    })
    expect(screen.getByDisplayValue('12456')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '登录' }))
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('验证码错误'))
    expect(screen.getByPlaceholderText('动态验证码（6 位）').value).toBe('')
  })
})

// 受控 pending promise 的手动放行（避免 useFakeTimers 与 RTL 异步工具纠缠）
async function actResolve(resolveFn) {
  await waitFor(() => expect(resolveFn).toBeTruthy())
  await act(async () => {
    resolveFn({})
  })
}
