// @vitest-environment jsdom
// 激活码页测试：无路由参数时表单渲染与空码禁用、粘贴完整注册链接自动提取裸码
// （extractCode 在 onChange 中生效）、手动提交走 /api/auth/validate-activation-code、
// 链接带码（/activate/<code>）自动验证——初始整页 loading、通过进注册页并写
// sessionStorage、无效/网络错误 toast。lib/api 的 apiFetch 返回 Response 形状
// （ok/status + json()，契约同 Devices.test.jsx）。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}))
vi.mock('../lib/api', () => ({ apiFetch: mocks.apiFetch }))
vi.mock('../components/AuthFooter', () => ({ default: () => <div>auth-footer</div> }))

import Activate from './Activate'

function jsonResponse(body, { ok = true, status = 200 } = {}) {
  return { ok, status, json: () => Promise.resolve(body) }
}

function renderActivate(path = '/activate') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/activate" element={<Activate />} />
        <Route path="/activate/:code" element={<Activate />} />
        <Route path="/register" element={<div>register-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

const codeInput = () => screen.getByPlaceholderText('请输入注册链接')

beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
})

describe('Activate · 表单渲染与输入预处理', () => {
  it('无路由参数：渲染表单，激活码为空时验证按钮禁用', () => {
    renderActivate()

    expect(screen.getByText('加入 Yi English')).toBeTruthy()
    expect(screen.getByRole('button', { name: '验证' }).disabled).toBe(true)
  })

  it('粘贴完整注册链接 → onChange 自动提取裸码回填', () => {
    renderActivate()

    fireEvent.change(codeInput(), {
      target: { value: 'https://www.lingoforge.fun/activate/lf-ABC123' },
    })

    expect(codeInput().value).toBe('lf-ABC123')
    expect(screen.getByRole('button', { name: '验证' }).disabled).toBe(false)
  })
})

describe('Activate · 手动提交', () => {
  it('校验通过 → POST 校验接口带裸码，写 sessionStorage 并跳转注册页', async () => {
    mocks.apiFetch.mockResolvedValue(jsonResponse({ valid: true }))
    renderActivate()

    fireEvent.change(codeInput(), {
      target: { value: 'https://www.lingoforge.fun/activate/lf-ABC123' },
    })
    fireEvent.click(screen.getByRole('button', { name: '验证' }))

    await waitFor(() => expect(mocks.apiFetch).toHaveBeenCalledTimes(1))
    const [url, opts] = mocks.apiFetch.mock.calls[0]
    expect(url).toBe('/api/auth/validate-activation-code')
    expect(opts.method).toBe('POST')
    expect(JSON.parse(opts.body)).toEqual({ code: 'lf-ABC123' })

    expect(await screen.findByText('register-page')).toBeTruthy()
    expect(sessionStorage.getItem('validated_activation_code')).toBe('lf-ABC123')
  })

  it('码无效 → toast 接口 message，停留本页不写 sessionStorage', async () => {
    mocks.apiFetch.mockResolvedValue(
      jsonResponse({ valid: false, message: '激活码无效或已使用' }, { ok: false })
    )
    renderActivate()

    fireEvent.change(codeInput(), { target: { value: 'lf-BAD' } })
    fireEvent.click(screen.getByRole('button', { name: '验证' }))

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('激活码无效或已使用'))
    expect(screen.getByRole('button', { name: '验证' })).toBeTruthy()
    expect(sessionStorage.getItem('validated_activation_code')).toBeNull()
  })

  it('请求抛错 → toast 验证失败兜底文案', async () => {
    mocks.apiFetch.mockRejectedValue(new Error('network down'))
    renderActivate()

    fireEvent.change(codeInput(), { target: { value: 'lf-ABC123' } })
    fireEvent.click(screen.getByRole('button', { name: '验证' }))

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('验证失败，请稍后重试'))
  })
})

describe('Activate · 路由带码自动验证（/activate/<code>）', () => {
  it('挂载即自动校验：先整页 loading，通过后直接进注册页', async () => {
    mocks.apiFetch.mockResolvedValue(jsonResponse({ valid: true }))
    renderActivate('/activate/lf-XYZ789')

    // 链接带码时初始即验证中，不闪表单
    expect(screen.getByText('验证激活码中...')).toBeTruthy()
    expect(mocks.apiFetch).toHaveBeenCalledTimes(1)

    expect(await screen.findByText('register-page')).toBeTruthy()
    expect(sessionStorage.getItem('validated_activation_code')).toBe('lf-XYZ789')
  })

  it('自动校验失败 → toast 报错并回落到表单（可改码重试）', async () => {
    mocks.apiFetch.mockResolvedValue(
      jsonResponse({ valid: false, message: '激活码无效' }, { ok: false })
    )
    renderActivate('/activate/lf-BAD')

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('激活码无效'))
    expect(screen.getByPlaceholderText('请输入注册链接').value).toBe('lf-BAD')
    expect(screen.getByRole('button', { name: '验证' })).toBeTruthy()
  })
})
