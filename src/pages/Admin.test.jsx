// @vitest-environment jsdom
// 管理后台页测试：不追求全覆盖，写行为冒烟 + 关键交互。
// 页内无 admin 闸门（路由层不挡、接口层 requireAdmin 兜底，见 Admin.jsx 头注释）——
// 非 admin 直链表现为：页面照常渲染，各 Tab 数据请求被拒 → 空态 + 加载失败 toast。
// api-admin 全量 vi.mock（对齐 api-admin.test.js / Recover.test.js 惯例），不碰网络；
// 时钟钉死（ExpiryBadge 的 Date.now 与已复制徽章的 new Date 都依赖当前时间），
// toFake 只取 Date，保持 RTL waitFor 的真实定时器可用。
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const api = vi.hoisted(() => ({
  fetchAdminUsers: vi.fn(),
  renewSubscription: vi.fn(),
  setMaxDevices: vi.fn(),
  fetchAdminCodes: vi.fn(),
  createCodes: vi.fn(),
  updateCode: vi.fn(),
  markCodeCopied: vi.fn(),
  fetchAdminAudit: vi.fn(),
  fetchTotpStatus: vi.fn(),
  setupTotp: vi.fn(),
  enableTotp: vi.fn(),
  disableTotp: vi.fn(),
}))

vi.mock('../lib/api-admin', () => api)

const toast = vi.hoisted(() => {
  const fn = vi.fn()
  fn.error = vi.fn()
  fn.success = vi.fn()
  return fn
})
vi.mock('sonner', () => ({ toast }))

vi.mock('../utils/clipboard', () => ({ copyText: vi.fn().mockResolvedValue(true) }))

import Admin from './Admin'

// 2026-09-30 12:00 本地时间
const PINNED = new Date(2026, 8, 30, 12, 0, 0)
function hoursFromNow(h) {
  return new Date(PINNED.getTime() + h * 3600e3).toISOString()
}

function makeUser(overrides = {}) {
  return {
    id: 1,
    username: 'alice',
    nickname: 'Alice',
    isAdmin: false,
    isGuest: false,
    hasTotp: false,
    subscriptionExpiresAt: null,
    createdAt: '2026-01-01T00:00:00Z',
    lastActiveAt: '2026-09-28T00:00:00Z',
    deviceCount: 1,
    maxDevices: null,
    ...overrides,
  }
}

function renderAdmin() {
  return render(
    <MemoryRouter>
      <Admin />
    </MemoryRouter>
  )
}

// 激活码行 fixture
function makeCode(overrides = {}) {
  return {
    id: 21,
    code: 'lf-AAA111',
    trialHours: 720,
    type: 'permanent',
    isActive: true,
    maxUses: 1,
    currentUses: 0,
    registeredUsers: 0,
    description: '202609 批次',
    issuedNote: '',
    linkCopiedAt: null,
    createdAt: '2026-09-01T00:00:00Z',
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(PINNED)
  // 各 Tab 挂载即拉列表，默认给空态，单测按需覆盖
  api.fetchAdminUsers.mockResolvedValue({ users: [], total: 0 })
  api.fetchAdminCodes.mockResolvedValue({ codes: [], total: 0 })
  api.fetchAdminAudit.mockResolvedValue({ logs: [], total: 0 })
  api.fetchTotpStatus.mockResolvedValue({ enabled: false })
  api.markCodeCopied.mockResolvedValue({ ok: true })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Admin · 页面骨架与非 admin 表现', () => {
  it('接口被 requireAdmin 拒绝（非 admin 直链）时页面仍渲染四 Tab，列表落空态并提示加载失败', async () => {
    api.fetchAdminUsers.mockRejectedValue(new Error('Not Found'))
    renderAdmin()

    // 页内无闸门：标题与四个 Tab 照常渲染
    expect(screen.getByText('管理后台')).toBeTruthy()
    expect(screen.getByText('用户')).toBeTruthy()
    expect(screen.getByText('激活码')).toBeTruthy()
    expect(screen.getByText('审计')).toBeTruthy()
    expect(screen.getByText('安全')).toBeTruthy()

    // 用户 Tab 请求被拒 → 空态 + toast（不崩、不白屏）
    expect(await screen.findByText('没有匹配的用户')).toBeTruthy()
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith('加载失败', { description: 'Not Found' })
    )
  })

  it('Tab 切换：激活码/审计/安全各自挂载并请求数据', async () => {
    renderAdmin()
    await screen.findByText('没有匹配的用户')

    fireEvent.click(screen.getByText('激活码'))
    await waitFor(() =>
      expect(api.fetchAdminCodes).toHaveBeenCalledWith({
        status: '',
        tier: '',
        page: 1,
        pageSize: 20,
      })
    )
    expect(await screen.findByText('没有匹配的码')).toBeTruthy()

    fireEvent.click(screen.getByText('审计'))
    await waitFor(() => expect(api.fetchAdminAudit).toHaveBeenCalledWith({ page: 1, pageSize: 20 }))
    expect(await screen.findByText('暂无操作记录')).toBeTruthy()
  })
})

describe('Admin · 用户 Tab', () => {
  it('列表渲染：用户名/昵称/管理员+2FA/访客/永久徽章，永久与 admin 行不出现续期按钮', async () => {
    api.fetchAdminUsers.mockResolvedValue({
      total: 4,
      users: [
        makeUser(), // alice：永久、正式
        makeUser({ id: 2, username: 'zyc', nickname: 'Z', isAdmin: true, hasTotp: true }),
        makeUser({ id: 3, username: 'guest1', nickname: 'guest1', isGuest: true }),
        makeUser({
          id: 4,
          username: 'dave',
          nickname: 'dave',
          subscriptionExpiresAt: hoursFromNow(3),
        }),
      ],
    })
    renderAdmin()

    expect(await screen.findByText('alice')).toBeTruthy()
    expect(screen.getByText('Alice')).toBeTruthy() // 昵称与用户名不同才显示
    expect(screen.getByText('zyc')).toBeTruthy()
    expect(screen.getByText('管理员')).toBeTruthy()
    expect(screen.getByText('2FA')).toBeTruthy()
    // 「访客」徽章限定在 guest1 行（scope 筛选 Chip 同文案）
    expect(within(screen.getByText('guest1').closest('.card')).getByText('访客')).toBeTruthy()
    expect(within(screen.getByText('alice').closest('.card')).getByText('永久')).toBeTruthy()
    // dave 还有 3 小时到期 → ceil(3/24)=1 → 1 天后到期
    expect(screen.getByText('1 天后到期')).toBeTruthy()

    // 操作按钮按行断言：dave（非永久、非 admin、非访客）有续期 + 设备上限；
    // alice 永久 → 无续期但有设备上限；admin/访客行无任何按钮
    expect(screen.getAllByText('续期').length).toBe(1)
    expect(screen.getAllByText('设备上限').length).toBe(2) // alice + dave
    const aliceRow = screen.getByText('alice').closest('.card')
    expect(within(aliceRow).queryByText('续期')).toBeNull()
    const zycRow = screen.getByText('zyc').closest('.card')
    expect(within(zycRow).queryByText('设备上限')).toBeNull()
    const guestRow = screen.getByText('guest1').closest('.card')
    expect(within(guestRow).queryByText('设备上限')).toBeNull()
    // 不足一页 → 无分页器
    expect(screen.queryByText('下一页')).toBeNull()
  })

  it('过期不足 24h 显示「已到期」而非「0 天后到期」（回归：ceil 负小数得 -0 误入将到期分支）', async () => {
    api.fetchAdminUsers.mockResolvedValue({
      total: 1,
      users: [makeUser({ id: 5, username: 'carol', subscriptionExpiresAt: hoursFromNow(-2) })],
    })
    renderAdmin()

    expect(await screen.findByText('carol')).toBeTruthy()
    // 徽章断言限定在用户行内（筛选栏的「已到期」Chip 与徽章同文案）
    const row = screen.getByText('carol').closest('.card')
    expect(within(row).getByText('已到期')).toBeTruthy()
    expect(screen.queryByText('0 天后到期')).toBeNull()
  })

  it('搜索提交与 scope/filter Chip 切换都会带参数重查并回到第 1 页', async () => {
    api.fetchAdminUsers.mockResolvedValue({ total: 45, users: [makeUser()] })
    renderAdmin()
    await screen.findByText('alice')

    fireEvent.change(screen.getByPlaceholderText('搜索用户名/昵称'), { target: { value: ' ali ' } })
    fireEvent.click(screen.getByText('搜索'))
    await waitFor(() =>
      expect(api.fetchAdminUsers).toHaveBeenLastCalledWith({
        scope: 'all',
        filter: '',
        search: 'ali', // trim 后
        page: 1,
        pageSize: 20,
      })
    )

    fireEvent.click(screen.getByText('访客'))
    await waitFor(() =>
      expect(api.fetchAdminUsers).toHaveBeenLastCalledWith({
        scope: 'guest',
        filter: '',
        search: 'ali',
        page: 1,
        pageSize: 20,
      })
    )

    fireEvent.click(screen.getByText('已到期'))
    await waitFor(() =>
      expect(api.fetchAdminUsers).toHaveBeenLastCalledWith({
        scope: 'guest',
        filter: 'expired',
        search: 'ali',
        page: 1,
        pageSize: 20,
      })
    )
  })

  it('续期弹窗：选档后调 renewSubscription(days)，成功后关弹窗并刷新列表', async () => {
    api.fetchAdminUsers.mockResolvedValue({
      total: 1,
      users: [makeUser({ id: 5, username: 'dave', subscriptionExpiresAt: hoursFromNow(3) })],
    })
    api.renewSubscription.mockResolvedValue({ success: true })
    renderAdmin()
    await screen.findByText('dave')

    fireEvent.click(screen.getByText('续期'))
    expect(screen.getByText('续期 · dave')).toBeTruthy()

    fireEvent.click(screen.getByText('90 天'))
    fireEvent.click(screen.getByText('续期 90 天'))
    await waitFor(() => expect(api.renewSubscription).toHaveBeenCalledWith(5, { days: 90 }))
    // 成功后弹窗关闭 + 重新拉列表
    await waitFor(() => expect(screen.queryByText('续期 · dave')).toBeNull())
    await waitFor(() => expect(api.fetchAdminUsers.mock.calls.length).toBeGreaterThanOrEqual(2))
  })

  it('续期弹窗「转为永久」调 renewSubscription(permanent: true)', async () => {
    api.fetchAdminUsers.mockResolvedValue({
      total: 1,
      users: [makeUser({ id: 5, username: 'dave', subscriptionExpiresAt: hoursFromNow(3) })],
    })
    api.renewSubscription.mockResolvedValue({ success: true })
    renderAdmin()
    await screen.findByText('dave')

    fireEvent.click(screen.getByText('续期'))
    fireEvent.click(screen.getByText('转为永久'))
    await waitFor(() => expect(api.renewSubscription).toHaveBeenCalledWith(5, { permanent: true }))
  })

  it('设备上限弹窗：不限 → value 0；全局默认 → value null', async () => {
    api.fetchAdminUsers.mockResolvedValue({
      total: 1,
      users: [makeUser({ id: 5, username: 'dave', maxDevices: 2 })],
    })
    api.setMaxDevices.mockResolvedValue({ success: true })
    renderAdmin()
    await screen.findByText('dave')

    fireEvent.click(screen.getByText('设备上限'))
    expect(screen.getByText('设备上限 · dave')).toBeTruthy()

    fireEvent.click(screen.getByText('不限'))
    fireEvent.click(screen.getByText('保存'))
    await waitFor(() => expect(api.setMaxDevices).toHaveBeenCalledWith(5, 0))
    await waitFor(() => expect(screen.queryByText('设备上限 · dave')).toBeNull())

    // 保存后列表刷新，再次打开选「全局默认」
    await screen.findByText('dave')
    fireEvent.click(screen.getByText('设备上限'))
    fireEvent.click(screen.getByText('全局默认'))
    fireEvent.click(screen.getByText('保存'))
    await waitFor(() => expect(api.setMaxDevices).toHaveBeenCalledWith(5, null))
  })
})

describe('Admin · 激活码 Tab', () => {
  async function openCodesTab(codes, total = codes.length) {
    api.fetchAdminCodes.mockResolvedValue({ codes, total })
    renderAdmin()
    fireEvent.click(screen.getByText('激活码'))
    if (codes.length) await screen.findByText(codes[0].code)
    else await screen.findByText('没有匹配的码')
  }

  it('生成表单：默认月卡/10 个，提交 createCodes 附 maxUses:1，结果面板列出新生成的码', async () => {
    api.createCodes.mockResolvedValue({
      codes: [makeCode({ id: 31, code: 'lf-NEW001' }), makeCode({ id: 32, code: 'lf-NEW002' })],
    })
    await openCodesTab([])

    fireEvent.change(screen.getByPlaceholderText('批次备注（如 202609 批次）'), {
      target: { value: '测试批次' },
    })
    fireEvent.click(screen.getByText('生成'))

    await waitFor(() =>
      expect(api.createCodes).toHaveBeenCalledWith({
        trialHours: 720,
        count: 10,
        description: '测试批次',
        maxUses: 1,
      })
    )
    expect(await screen.findByText('新生成的注册码（2 个）')).toBeTruthy()
    expect(screen.getByText('lf-NEW001')).toBeTruthy()
    expect(screen.getByText('lf-NEW002')).toBeTruthy()
    await waitFor(() => expect(toast).toHaveBeenCalledWith('已生成 2 个月卡码'))
  })

  it('停用可用码 / 启用已停用码：updateCode 传取反后的 isActive', async () => {
    await openCodesTab([
      makeCode({ id: 21, code: 'lf-AAA111', isActive: true }),
      makeCode({ id: 22, code: 'lf-BBB222', isActive: false }),
    ])
    // 已停用徽章限定在 lf-BBB222 行（状态筛选 Chip 同文案）
    const inactiveRow = screen.getByText('lf-BBB222').closest('.card')
    expect(within(inactiveRow).getByText('已停用')).toBeTruthy()

    fireEvent.click(screen.getByText('停用'))
    await waitFor(() => expect(api.updateCode).toHaveBeenCalledWith(21, { isActive: false }))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('已停用 lf-AAA111'))

    fireEvent.click(screen.getByText('启用'))
    await waitFor(() => expect(api.updateCode).toHaveBeenCalledWith(22, { isActive: true }))
  })

  it('复制注册链接：复制完整链接 + 乐观显示「已复制」徽章 + markCodeCopied 打点', async () => {
    const { copyText } = await import('../utils/clipboard')
    await openCodesTab([
      makeCode({ id: 21, code: 'lf-AAA111', linkCopiedAt: null }),
      makeCode({
        id: 22,
        code: 'lf-BBB222',
        linkCopiedAt: new Date(2026, 8, 28, 9, 5).toISOString(),
      }),
    ])

    // 既有徽章按 M-d HH:mm 展示
    expect(screen.getByText('已复制 9-28 09:05')).toBeTruthy()
    // lf-AAA111 尚无徽章
    expect(screen.queryByText(/^已复制 9-30/)).toBeNull()

    fireEvent.click(
      within(screen.getByText('lf-AAA111').closest('.card')).getByTitle('复制注册链接')
    )
    await waitFor(() =>
      expect(copyText).toHaveBeenCalledWith('https://www.lingoforge.fun/activate/lf-AAA111')
    )
    await waitFor(() => expect(api.markCodeCopied).toHaveBeenCalledWith(21))
    // 乐观徽章（时钟钉死在 9-30 12:00）
    expect(await screen.findByText('已复制 9-30 12:00')).toBeTruthy()
    await waitFor(() => expect(toast).toHaveBeenCalledWith('注册链接已复制'))
  })
})

describe('Admin · 审计 Tab', () => {
  it('渲染操作记录：动作名映射、目标类型与 IP；翻页带 page 参数', async () => {
    api.fetchAdminAudit.mockResolvedValue({
      total: 25,
      logs: [
        {
          id: 1,
          adminUsername: 'zyc',
          action: 'renew_subscription',
          targetType: 'user',
          targetId: 5,
          createdAt: '2026-09-29T10:30:00Z',
          ip: '1.2.3.4',
          detail: '+30 天',
        },
      ],
    })
    renderAdmin()
    fireEvent.click(screen.getByText('审计'))
    expect(await screen.findByText('zyc')).toBeTruthy()
    expect(screen.getByText('续期')).toBeTruthy() // ACTION_LABEL 映射
    expect(screen.getByText(/用户 #5/)).toBeTruthy()
    expect(screen.getByText(/IP 1\.2\.3\.4/)).toBeTruthy()

    // 25 条 / 20 每页 → 2 页，翻页带 page:2
    fireEvent.click(screen.getByText('下一页'))
    await waitFor(() =>
      expect(api.fetchAdminAudit).toHaveBeenLastCalledWith({ page: 2, pageSize: 20 })
    )
  })
})

describe('Admin · 安全 Tab（TOTP）', () => {
  it('开启流程：setup 拿密钥 → 不足 6 位前端拦截 → 6 位码 enableTotp → 状态刷新为已开启', async () => {
    api.fetchTotpStatus
      .mockResolvedValueOnce({ enabled: false }) // 挂载
      .mockResolvedValueOnce({ enabled: true }) // enable 成功后 load
    api.setupTotp.mockResolvedValue({ secret: 'ABC234DEF', otpauthUrl: 'otpauth://totp/x' })
    api.enableTotp.mockResolvedValue({ success: true })
    renderAdmin()

    fireEvent.click(screen.getByText('安全'))
    expect(await screen.findByText('未开启')).toBeTruthy()

    fireEvent.click(screen.getByText('开启两步验证'))
    await waitFor(() => expect(api.setupTotp).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('ABC234DEF')).toBeTruthy()

    // 空码 / 5 位码：前端校验拦截，不调 API
    fireEvent.click(screen.getByText('确认开启'))
    expect(api.enableTotp).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalledWith('请输入 6 位动态验证码')

    fireEvent.change(screen.getByPlaceholderText('6 位验证码'), { target: { value: '12345' } })
    fireEvent.click(screen.getByText('确认开启'))
    expect(api.enableTotp).not.toHaveBeenCalled()

    fireEvent.change(screen.getByPlaceholderText('6 位验证码'), { target: { value: '123456' } })
    fireEvent.click(screen.getByText('确认开启'))
    await waitFor(() => expect(api.enableTotp).toHaveBeenCalledWith('ABC234DEF', '123456'))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('两步验证已开启'))
    // 状态重查 → 已开启 + 关闭入口出现
    expect(await screen.findByText('已开启')).toBeTruthy()
    expect(screen.getByPlaceholderText('当前验证码')).toBeTruthy()
  })

  it('关闭流程：需 6 位码，disableTotp 携码调用，成功后回到未开启', async () => {
    api.fetchTotpStatus
      .mockResolvedValueOnce({ enabled: true }) // 挂载
      .mockResolvedValueOnce({ enabled: false }) // disable 成功后 load
    api.disableTotp.mockResolvedValue({ success: true })
    renderAdmin()

    fireEvent.click(screen.getByText('安全'))
    expect(await screen.findByText('已开启')).toBeTruthy()

    // 3 位码被拦截
    fireEvent.change(screen.getByPlaceholderText('当前验证码'), { target: { value: '123' } })
    fireEvent.click(screen.getByText('关闭两步验证'))
    expect(api.disableTotp).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalledWith('请输入 6 位动态验证码')

    fireEvent.change(screen.getByPlaceholderText('当前验证码'), { target: { value: '654321' } })
    fireEvent.click(screen.getByText('关闭两步验证'))
    await waitFor(() => expect(api.disableTotp).toHaveBeenCalledWith('654321'))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('两步验证已关闭'))
    expect(await screen.findByText('未开启')).toBeTruthy()
  })
})
