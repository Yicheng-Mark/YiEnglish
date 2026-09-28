// @vitest-environment jsdom
// Recover 找回密码页测试（2026-09-17 双要素流程）：
// 1) 粘贴完整注册链接自动提取激活码，lookup 成功进入第二步并显示打码用户名；
// 2) 第二步表单校验链（当前用户名/新用户名格式/密码长度/组成/两次一致）；
// 3) 重置成功 → recoverReset 参数透传 + 导航回首页；
// 4) TOTP_REQUIRED/TOTP_INVALID → 动态验证码输入框出现/清空后携带验证码重发。
// useAuth（recoverLookup/recoverReset）与 sonner toast 全 mock。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  recoverLookup: vi.fn(),
  recoverReset: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}))
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ recoverLookup: mocks.recoverLookup, recoverReset: mocks.recoverReset }),
}))
vi.mock('../components/AuthFooter', () => ({ default: () => <div>auth-footer</div> }))

import Recover from './Recover'

const PH = {
  code: '请输入注册链接',
  currentUsername: '当前用户名（凭此确认账号归属）',
  newUsername: '新用户名（可选，3-30 位，字母/数字/下划线/中文）',
  password: '新密码（8+ 位，含字母和数字）',
  confirm: '确认新密码',
  totp: '动态验证码（6 位）',
}

function renderAt(path = '/recover') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/recover" element={<Recover />} />
        <Route path="/recover/:code" element={<Recover />} />
        <Route path="/" element={<div>home-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

// 走完第一步：粘贴完整链接 → 提取码 lookup → 进入第二步
async function goToStep2(masked = 'z***g') {
  mocks.recoverLookup.mockResolvedValue({ usernameMasked: masked })
  fireEvent.change(screen.getByPlaceholderText(PH.code), {
    target: { value: 'https://www.lingoforge.fun/activate/lf-ABC123' },
  })
  fireEvent.click(screen.getByText('查找账号'))
  await waitFor(() => expect(screen.getByText('重置并登录')).toBeTruthy())
  // 提取后的裸码经 recoverLookup 参数断言（第二步不再渲染激活码输入框）
  expect(screen.getByDisplayValue(masked)).toBeTruthy()
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Recover · 第一步：凭注册链接定位账号', () => {
  it('粘贴完整链接自动提取激活码，lookup 成功 → 第二步显示打码用户名', async () => {
    renderAt()
    await goToStep2('z***g')
    expect(mocks.recoverLookup).toHaveBeenCalledWith('lf-ABC123')
  })

  it('lookup 失败 → toast 报错并停留在第一步', async () => {
    mocks.recoverLookup.mockRejectedValue(new Error('激活码无效'))
    renderAt()

    fireEvent.change(screen.getByPlaceholderText(PH.code), { target: { value: 'lf-BAD' } })
    fireEvent.click(screen.getByText('查找账号'))
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('激活码无效'))
    expect(screen.getByText('查找账号')).toBeTruthy()
    expect(screen.queryByText('重置并登录')).toBeNull()
  })

  it('URL 自带激活码（/recover/lf-XYZ789）→ 第一步输入框预填', () => {
    renderAt('/recover/lf-XYZ789')

    expect(screen.getByDisplayValue('lf-XYZ789')).toBeTruthy()
  })
})

describe('Recover · 第二步：表单校验链', () => {
  it('缺当前用户名 / 新用户名过短 / 密码过短 / 缺数字 / 两次不一致 → 各自 toast，不调 recoverReset', async () => {
    renderAt()
    await goToStep2()

    const submit = () => fireEvent.click(screen.getByText('重置并登录'))
    const setField = (ph, value) =>
      fireEvent.change(screen.getByPlaceholderText(ph), { target: { value } })

    submit() // 当前用户名为空
    expect(mocks.toastError).toHaveBeenCalledWith('请输入该账号的当前用户名')

    setField(PH.currentUsername, 'zyc')
    setField(PH.newUsername, 'ab') // 新用户名 2 位
    submit()
    expect(mocks.toastError).toHaveBeenCalledWith(
      '新用户名需 3-30 位，支持字母、数字、下划线、中文'
    )

    setField(PH.newUsername, '')
    setField(PH.password, 'short1') // 6 位
    submit()
    expect(mocks.toastError).toHaveBeenCalledWith('密码至少 8 位')

    setField(PH.password, 'onlyletters') // 无数字
    submit()
    expect(mocks.toastError).toHaveBeenCalledWith('密码需包含至少一个字母和一个数字')

    setField(PH.password, 'newpass1')
    setField(PH.confirm, 'newpass2') // 两次不一致
    submit()
    expect(mocks.toastError).toHaveBeenCalledWith('两次密码不一致')

    expect(mocks.recoverReset).not.toHaveBeenCalled()
  })
})

describe('Recover · 重置与 TOTP 双要素', () => {
  it('校验通过 → recoverReset 透传（码/当前用户名/密码/可选新用户名）并导航回首页', async () => {
    mocks.recoverReset.mockResolvedValue({})
    renderAt()
    await goToStep2()

    fireEvent.change(screen.getByPlaceholderText(PH.currentUsername), {
      target: { value: ' zyc ' },
    })
    fireEvent.change(screen.getByPlaceholderText(PH.newUsername), { target: { value: 'newname' } })
    fireEvent.change(screen.getByPlaceholderText(PH.password), { target: { value: 'newpass1' } })
    fireEvent.change(screen.getByPlaceholderText(PH.confirm), { target: { value: 'newpass1' } })
    fireEvent.click(screen.getByText('重置并登录'))

    await waitFor(() => expect(mocks.recoverReset).toHaveBeenCalledTimes(1))
    expect(mocks.recoverReset).toHaveBeenCalledWith(
      'lf-ABC123',
      'zyc',
      'newpass1',
      'newname',
      undefined
    )
    expect(mocks.toastSuccess).toHaveBeenCalledWith('重置成功')
    expect(await screen.findByText('home-page')).toBeTruthy()
  })

  it('TOTP_REQUIRED → 出现验证码框；填 6 位码后携带第 5 参重发', async () => {
    const totpError = Object.assign(new Error('需要两步验证'), { code: 'TOTP_REQUIRED' })
    mocks.recoverReset.mockRejectedValueOnce(totpError).mockResolvedValueOnce({})
    renderAt()
    await goToStep2()

    fireEvent.change(screen.getByPlaceholderText(PH.currentUsername), { target: { value: 'zyc' } })
    fireEvent.change(screen.getByPlaceholderText(PH.password), { target: { value: 'newpass1' } })
    fireEvent.change(screen.getByPlaceholderText(PH.confirm), { target: { value: 'newpass1' } })
    fireEvent.click(screen.getByText('重置并登录'))

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('需要两步验证'))
    expect(screen.getByPlaceholderText(PH.totp)).toBeTruthy()

    fireEvent.change(screen.getByPlaceholderText(PH.totp), { target: { value: '12a456' } })
    expect(screen.getByDisplayValue('12456')).toBeTruthy() // 非数字被滤掉

    fireEvent.change(screen.getByPlaceholderText(PH.totp), { target: { value: '123456' } })
    fireEvent.click(screen.getByText('重置并登录'))

    await waitFor(() => expect(mocks.recoverReset).toHaveBeenCalledTimes(2))
    expect(mocks.recoverReset).toHaveBeenLastCalledWith(
      'lf-ABC123',
      'zyc',
      'newpass1',
      undefined,
      '123456'
    )
    expect(mocks.toastSuccess).toHaveBeenCalledWith('重置成功')
  })

  it('TOTP_INVALID → 验证码被清空待重填', async () => {
    const invalid = Object.assign(new Error('验证码错误'), { code: 'TOTP_INVALID' })
    mocks.recoverReset.mockRejectedValueOnce(
      Object.assign(new Error('需要两步验证'), { code: 'TOTP_REQUIRED' })
    )
    mocks.recoverReset.mockRejectedValueOnce(invalid)
    renderAt()
    await goToStep2()

    fireEvent.change(screen.getByPlaceholderText(PH.currentUsername), { target: { value: 'zyc' } })
    fireEvent.change(screen.getByPlaceholderText(PH.password), { target: { value: 'newpass1' } })
    fireEvent.change(screen.getByPlaceholderText(PH.confirm), { target: { value: 'newpass1' } })
    fireEvent.click(screen.getByText('重置并登录'))
    await waitFor(() => expect(screen.getByPlaceholderText(PH.totp)).toBeTruthy())

    fireEvent.change(screen.getByPlaceholderText(PH.totp), { target: { value: '000000' } })
    fireEvent.click(screen.getByText('重置并登录'))
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('验证码错误'))

    expect(screen.getByPlaceholderText(PH.totp).value).toBe('') // 已清空
    expect(mocks.toastSuccess).not.toHaveBeenCalled()
  })
})
