// @vitest-environment jsdom
// 个人中心页测试：锚定「每日目标」入口回归——8fe1c91 重构误删 settingsItems 里的
// { label: '每日目标', action: () => setGoalModal(true) }（Modal 本体与
// setDailyGoalMinutes 链路一直在，只是入口丢了，用户无路可达）。旧代码下列表
// 不出现「每日目标」，首个断言必失败。
// 依赖全 mock（对齐 Admin.test.jsx 惯例）：useAuth / useUserConfig / useProfileStore
// 直接给平面对象，react-router 用真实 MemoryRouter 承载 useNavigate，不碰网络。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const profile = vi.hoisted(() => ({
  nickname: '学习者',
  signature: '',
  avatar: '',
  dailyGoalMinutes: 30,
  setProfile: vi.fn(),
  setAvatar: vi.fn(),
  setDailyGoalMinutes: vi.fn(),
}))

const auth = vi.hoisted(() => ({
  logout: vi.fn().mockResolvedValue(undefined),
  user: { id: 1, username: 'zyc', nickname: '学习者' },
}))

const config = vi.hoisted(() => ({ theme: 'light', setTheme: vi.fn() }))

const toast = vi.hoisted(() => vi.fn())

vi.mock('../hooks/useUserConfig', () => ({ useUserConfig: () => config }))
vi.mock('../hooks/useProfileStore', () => ({ useProfileStore: () => profile }))
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => auth }))
vi.mock('sonner', () => ({ toast }))
vi.mock('../utils/clipboard', () => ({ copyText: vi.fn().mockResolvedValue(true) }))

import PersonalCenter from './PersonalCenter'

function renderCenter() {
  return render(
    <MemoryRouter>
      <PersonalCenter />
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('PersonalCenter · 设置列表', () => {
  it('设置列表包含「每日目标」入口（回归：8fe1c91 误删入口）', () => {
    renderCenter()

    expect(screen.getByText('每日目标')).toBeTruthy()
    // 同列表其余入口不受影响
    expect(screen.getByText('学习方法')).toBeTruthy()
    expect(screen.getByText('模式切换')).toBeTruthy()
  })
})

describe('PersonalCenter · 每日目标弹窗（回归：入口丢失后 Modal 无路可达）', () => {
  it('点击「每日目标」弹出档位 Modal，含全部 7 档预设分钟', () => {
    renderCenter()

    fireEvent.click(screen.getByText('每日目标'))

    // Modal 标题与列表项同文案，用 heading 角色区分（列表项是 button 不是 heading）
    expect(screen.getByRole('heading', { name: '每日目标' })).toBeTruthy()
    for (const mins of [10, 20, 30, 45, 60, 90, 120]) {
      expect(screen.getByRole('button', { name: `${mins} 分钟` })).toBeTruthy()
    }
  })

  it('选档位后调 profile.setDailyGoalMinutes(分钟值) 并关闭 Modal', async () => {
    profile.setDailyGoalMinutes.mockResolvedValue(undefined)
    renderCenter()

    fireEvent.click(screen.getByText('每日目标'))
    fireEvent.click(screen.getByRole('button', { name: '45 分钟' }))

    await waitFor(() => expect(profile.setDailyGoalMinutes).toHaveBeenCalledWith(45))
    await waitFor(() => expect(screen.queryByRole('heading', { name: '每日目标' })).toBeNull())
    await waitFor(() => expect(toast).toHaveBeenCalledWith('每日目标已设为 45 分钟'))
  })
})
