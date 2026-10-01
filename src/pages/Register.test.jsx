// @vitest-environment jsdom
// 注册页测试：激活码从 sessionStorage（validated_activation_code）预填且只读、
// 表单校验链（用户名格式/密码长度/组成/两次一致）、成功提交 register 透参与
// sessionStorage 清理、失败 toast。useAuth（register）、sonner、AuthFooter 全 mock。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}))
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ register: mocks.register }),
}))
vi.mock('../components/AuthFooter', () => ({ default: () => <div>auth-footer</div> }))

import Register from './Register'

const PH = {
  code: '激活码',
  username: '用户名（3-30 位，字母/数字/下划线/中文）',
  nickname: '昵称（选填，默认同用户名）',
  password: '密码（8+ 位，含字母和数字）',
  confirm: '确认密码',
}

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/" element={<div>home-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

const setField = (ph, value) =>
  fireEvent.change(screen.getByPlaceholderText(ph), { target: { value } })

function fillValidForm({ username = 'newuser', nickname, password = 'pass1234' } = {}) {
  setField(PH.username, username)
  if (nickname !== undefined) setField(PH.nickname, nickname)
  setField(PH.password, password)
  setField(PH.confirm, password)
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: '注册' }))

beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
})

describe('Register · 激活码预填', () => {
  it('sessionStorage 有已验证激活码 → 输入框预填且只读', () => {
    sessionStorage.setItem('validated_activation_code', 'lf-ABC123')
    renderRegister()

    const codeInput = screen.getByPlaceholderText(PH.code)
    expect(codeInput.value).toBe('lf-ABC123')
    expect(codeInput.readOnly).toBe(true)
  })

  it('sessionStorage 为空 → 激活码输入框为空', () => {
    renderRegister()
    expect(screen.getByPlaceholderText(PH.code).value).toBe('')
  })
})

describe('Register · 表单校验链', () => {
  it('缺激活码 / 缺用户名 / 用户名过短 / 密码过短 / 缺数字 / 两次不一致 → 逐项 toast，不调 register', () => {
    sessionStorage.setItem('validated_activation_code', 'lf-ABC123')
    renderRegister()

    submit() // 激活码已预填非空 → 走用户名为空分支
    expect(mocks.toastError).toHaveBeenCalledWith('请输入用户名')

    setField(PH.username, 'ab') // 2 位过短
    submit()
    expect(mocks.toastError).toHaveBeenCalledWith('用户名需 3-30 位，支持字母、数字、下划线、中文')

    setField(PH.username, 'newuser')
    setField(PH.password, 'short1') // 6 位
    submit()
    expect(mocks.toastError).toHaveBeenCalledWith('密码至少 8 位')

    setField(PH.password, 'onlyletters') // 无数字
    submit()
    expect(mocks.toastError).toHaveBeenCalledWith('密码需包含至少一个字母和一个数字')

    setField(PH.password, 'pass1234')
    setField(PH.confirm, 'pass1235') // 两次不一致
    submit()
    expect(mocks.toastError).toHaveBeenCalledWith('两次密码不一致')

    expect(mocks.register).not.toHaveBeenCalled()
  })

  it('激活码为空时提交 → toast 请输入激活码', () => {
    renderRegister() // sessionStorage 为空 → 激活码空

    fillValidForm()
    submit()

    expect(mocks.toastError).toHaveBeenCalledWith('请输入激活码')
    expect(mocks.register).not.toHaveBeenCalled()
  })
})

describe('Register · 提交流程', () => {
  it('校验通过 → register 透传（用户名 trim / 密码 / 昵称缺省 undefined / 激活码 trim），成功后清 key 并回首页', async () => {
    sessionStorage.setItem('validated_activation_code', 'lf-ABC123')
    mocks.register.mockResolvedValue({})
    renderRegister()

    setField(PH.username, ' newuser ')
    setField(PH.password, 'pass1234')
    setField(PH.confirm, 'pass1234')
    submit()

    await waitFor(() =>
      expect(mocks.register).toHaveBeenCalledWith('newuser', 'pass1234', undefined, 'lf-ABC123')
    )
    expect(mocks.toastSuccess).toHaveBeenCalledWith('注册成功')
    expect(sessionStorage.getItem('validated_activation_code')).toBeNull()
    expect(await screen.findByText('home-page')).toBeTruthy()
  })

  it('填了昵称 → 作为第 3 参透传（trim）', async () => {
    sessionStorage.setItem('validated_activation_code', 'lf-ABC123')
    mocks.register.mockResolvedValue({})
    renderRegister()

    fillValidForm({ nickname: ' 小明 ' })
    submit()

    await waitFor(() =>
      expect(mocks.register).toHaveBeenCalledWith('newuser', 'pass1234', '小明', 'lf-ABC123')
    )
  })

  it('register 失败 → toast 错误信息，停留注册页且不清激活码 key', async () => {
    sessionStorage.setItem('validated_activation_code', 'lf-ABC123')
    mocks.register.mockRejectedValue(new Error('激活码已被使用'))
    renderRegister()

    fillValidForm()
    submit()

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('激活码已被使用'))
    expect(screen.getByRole('button', { name: '注册' })).toBeTruthy()
    expect(sessionStorage.getItem('validated_activation_code')).toBe('lf-ABC123')
  })
})
