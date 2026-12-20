// @vitest-environment jsdom
// 个人中心页测试：锚定「每日目标」入口回归——8fe1c91 重构误删 settingsItems 里的
// { label: '每日目标', action: () => setGoalModal(true) }（Modal 本体与
// setDailyGoalMinutes 链路一直在，只是入口丢了，用户无路可达）。旧代码下列表
// 不出现「每日目标」，首个断言必失败。
// 依赖全 mock（对齐 Admin.test.jsx 惯例）：useAuth / useUserConfig / useProfileStore
// 直接给平面对象，react-router 用真实 MemoryRouter 承载 useNavigate，不碰网络。
// AI 伙伴设置（AI 助手恢复回归，入口与弹窗曾在 2026-09-11 归档时整体移除）：
// lib/ai-settings 只替换走网络的函数（风格增删改查 / 清记忆），isAIAssistantHidden /
// setAIAssistantHidden 保持真实——「显示 AI 助手」开关要端到端断言写 localStorage
// （lingoforge_ai_hidden）+ 广播 ai-visibility-change（App.jsx 的 AIAssistantGate 监听该
// 事件放行悬浮球），整体 mock 掉就只能断言「调了 setAIAssistantHidden」。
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

const aiSettings = vi.hoisted(() => ({
  fetchStyles: vi.fn(),
  switchStyle: vi.fn(),
  updateCustomName: vi.fn(),
  updateGender: vi.fn(),
  updateCustomPrompt: vi.fn(),
  resetPersonality: vi.fn(),
  clearMemory: vi.fn(),
}))

vi.mock('../hooks/useUserConfig', () => ({ useUserConfig: () => config }))
vi.mock('../hooks/useProfileStore', () => ({ useProfileStore: () => profile }))
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => auth }))
vi.mock('sonner', () => ({ toast }))
vi.mock('../utils/clipboard', () => ({ copyText: vi.fn().mockResolvedValue(true) }))
vi.mock('../lib/ai-settings', async (importOriginal) => ({
  ...(await importOriginal()),
  ...aiSettings,
}))

import PersonalCenter from './PersonalCenter'

const FULL_USER = { id: 1, username: 'zyc', nickname: '学习者' }

// GET /api/style → { current, all } 的最小形态（字段名对齐后端契约）
const STYLES = {
  current: {
    style_key: 'teacher',
    name: '严肃',
    custom_name: '小雅',
    gender: 'female',
    custom_prompt: null,
  },
  all: [
    { style_key: 'teacher', name: '严肃' },
    { style_key: 'cute', name: '活泼' },
    { style_key: 'gentle', name: '温柔' },
    { style_key: 'custom', name: '自定义' },
  ],
}

function renderCenter() {
  return render(
    <MemoryRouter>
      <PersonalCenter />
    </MemoryRouter>
  )
}

// 当前风格 pill 的高亮：active 分支带 bg-primary，inactive 分支是 bg-gray-100
const ACTIVE_PILL = /\bbg-primary\b/

beforeEach(() => {
  vi.clearAllMocks()
  // 用例可能改写 auth.user（体验账号），每个用例从正式账号起步
  auth.user = FULL_USER
  // 风格请求默认挂起不返回：不关心风格的用例里弹窗保持「加载中」形态，也避免 then 里的
  // setState 落在 act 之外；需要风格列表的用例自行 mockResolvedValue
  aiSettings.fetchStyles.mockImplementation(() => new Promise(() => {}))
  localStorage.clear()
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

describe('PersonalCenter · AI 伙伴设置（AI 助手恢复回归：入口与弹窗曾随归档整体移除）', () => {
  it('体验账号（isTrial）：不显示「AI 伙伴设置」入口，也不请求风格配置', () => {
    auth.user = { id: 2, username: 'trialer', nickname: '体验用户', isTrial: true }
    renderCenter()

    // 入口按钮含 emoji 前缀（🤖 AI 伙伴设置），用正则匹配
    expect(screen.queryByRole('button', { name: /AI 伙伴设置/ })).toBeNull()
    // 同列表其余入口不受影响
    expect(screen.getByText('每日目标')).toBeTruthy()
    // AI 为正式账号功能：体验账号不发 /api/style 请求（后端本会 403 TRIAL_FORBIDDEN）
    expect(aiSettings.fetchStyles).not.toHaveBeenCalled()
  })

  it('正式账号：显示「AI 伙伴设置」入口并加载风格；点击弹出「AI 伙伴设置」弹窗', () => {
    renderCenter()

    expect(screen.getByRole('button', { name: /AI 伙伴设置/ })).toBeTruthy()
    expect(aiSettings.fetchStyles).toHaveBeenCalledTimes(1)
    // 未打开前没有弹窗标题（列表项是 button，弹窗标题是 heading）
    expect(screen.queryByRole('heading', { name: 'AI 伙伴设置' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /AI 伙伴设置/ }))

    expect(screen.getByRole('heading', { name: 'AI 伙伴设置' })).toBeTruthy()
    // 弹窗顶部是悬浮球显隐开关
    expect(screen.getByText('显示 AI 助手')).toBeTruthy()
    expect(screen.getByRole('checkbox')).toBeTruthy()
  })

  it('「显示 AI 助手」开关：写 lingoforge_ai_hidden 并广播 ai-visibility-change，再点一次隐藏', () => {
    // 未显式开启过 → 默认隐藏（isAIAssistantHidden 只认 localStorage 的 "false"）
    expect(localStorage.getItem('lingoforge_ai_hidden')).toBeNull()
    const onVisibility = vi.fn()
    window.addEventListener('ai-visibility-change', onVisibility)
    try {
      renderCenter()
      fireEvent.click(screen.getByRole('button', { name: /AI 伙伴设置/ }))
      expect(screen.getByRole('checkbox').checked).toBe(false)

      // 开启：落盘 "false" + 广播事件（AIAssistantGate 监听后放行悬浮球）
      fireEvent.click(screen.getByRole('checkbox'))
      expect(localStorage.getItem('lingoforge_ai_hidden')).toBe('false')
      expect(onVisibility).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('checkbox').checked).toBe(true)

      // 关闭：落盘 "true" + 再广播一次
      fireEvent.click(screen.getByRole('checkbox'))
      expect(localStorage.getItem('lingoforge_ai_hidden')).toBe('true')
      expect(onVisibility).toHaveBeenCalledTimes(2)
      expect(screen.getByRole('checkbox').checked).toBe(false)
    } finally {
      window.removeEventListener('ai-visibility-change', onVisibility)
    }
  })

  it('切换风格：点击风格 pill 调 switchStyle(styleKey)，成功后高亮跟随切换并 toast', async () => {
    aiSettings.fetchStyles.mockResolvedValue(STYLES)
    aiSettings.switchStyle.mockResolvedValue({ success: true })
    renderCenter()
    fireEvent.click(screen.getByRole('button', { name: /AI 伙伴设置/ }))

    // 风格列表加载后渲染 pill；当前风格「严肃」高亮
    const cute = await screen.findByRole('button', { name: '活泼' })
    const teacher = screen.getByRole('button', { name: '严肃' })
    expect(teacher.className).toMatch(ACTIVE_PILL)
    expect(cute.className).not.toMatch(ACTIVE_PILL)

    fireEvent.click(cute)

    await waitFor(() => expect(aiSettings.switchStyle).toHaveBeenCalledWith('cute'))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('已切换为 活泼'))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '活泼' }).className).toMatch(ACTIVE_PILL)
    )
    expect(screen.getByRole('button', { name: '严肃' }).className).not.toMatch(ACTIVE_PILL)
    // 切换只换风格，自定义名称保留
    expect(screen.getByText('小雅')).toBeTruthy()
  })

  it('切换风格失败：toast 展示错误文案、当前风格不变、弹窗可继续操作', async () => {
    aiSettings.fetchStyles.mockResolvedValue(STYLES)
    aiSettings.switchStyle.mockRejectedValue(new Error('AI 服务未配置'))
    renderCenter()
    fireEvent.click(screen.getByRole('button', { name: /AI 伙伴设置/ }))
    await screen.findByRole('button', { name: '活泼' })

    fireEvent.click(screen.getByRole('button', { name: '活泼' }))

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith('切换失败，请重试', { description: 'AI 服务未配置' })
    )
    // 弹窗仍在、当前风格仍是「严肃」（失败不改本地状态）
    expect(screen.getByRole('heading', { name: 'AI 伙伴设置' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '严肃' }).className).toMatch(ACTIVE_PILL)
    expect(screen.getByRole('button', { name: '活泼' }).className).not.toMatch(ACTIVE_PILL)
    // 仍可继续点击其他风格（未崩溃）
    fireEvent.click(screen.getByRole('button', { name: '温柔' }))
    await waitFor(() => expect(aiSettings.switchStyle).toHaveBeenCalledTimes(2))
  })

  it('名称 / 性别 / 清除记忆：分别调 updateCustomName / updateGender / clearMemory（二次确认后）', async () => {
    aiSettings.fetchStyles.mockResolvedValue(STYLES)
    aiSettings.updateCustomName.mockResolvedValue({})
    aiSettings.updateGender.mockResolvedValue({})
    aiSettings.clearMemory.mockResolvedValue({})
    renderCenter()
    fireEvent.click(screen.getByRole('button', { name: /AI 伙伴设置/ }))
    await screen.findByRole('button', { name: '活泼' })

    // 改名：弹窗里的「编辑」在 DOM 中排在资料头部的「编辑」之后，取最后一个
    const editButtons = screen.getAllByRole('button', { name: '编辑' })
    fireEvent.click(editButtons[editButtons.length - 1])
    const nameInput = screen.getByPlaceholderText('给 TA 起个名字吧...')
    expect(nameInput.value).toBe('小雅')
    fireEvent.change(nameInput, { target: { value: '小智' } })
    fireEvent.keyDown(nameInput, { key: 'Enter' })
    await waitFor(() => expect(aiSettings.updateCustomName).toHaveBeenCalledWith('小智'))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('名称已更新'))
    await waitFor(() => expect(screen.getByText('小智')).toBeTruthy())

    // 性别：当前 female，点「男」
    expect(screen.getByRole('button', { name: '女' }).className).toMatch(ACTIVE_PILL)
    fireEvent.click(screen.getByRole('button', { name: '男' }))
    await waitFor(() => expect(aiSettings.updateGender).toHaveBeenCalledWith('male'))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('性别已更新'))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '男' }).className).toMatch(ACTIVE_PILL)
    )

    // 清除记忆：需二次确认，确认后才调接口，成功后确认条收起
    fireEvent.click(screen.getByRole('button', { name: '清除记忆' }))
    expect(screen.getByText(/确定清除记忆？/)).toBeTruthy()
    expect(aiSettings.clearMemory).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '确定' }))
    await waitFor(() => expect(aiSettings.clearMemory).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('记忆已清除'))
    await waitFor(() => expect(screen.queryByText(/确定清除记忆？/)).toBeNull())
    expect(screen.getByRole('button', { name: '清除记忆' })).toBeTruthy()
  })

  it('切到「自定义」风格：无描述时自动展开编辑器，保存调 updateCustomPrompt，重置性格调 resetPersonality', async () => {
    aiSettings.fetchStyles.mockResolvedValue(STYLES)
    aiSettings.switchStyle.mockResolvedValue({})
    aiSettings.updateCustomPrompt.mockResolvedValue({ customPrompt: '温柔耐心' })
    aiSettings.resetPersonality.mockResolvedValue({})
    renderCenter()
    fireEvent.click(screen.getByRole('button', { name: /AI 伙伴设置/ }))

    fireEvent.click(await screen.findByRole('button', { name: '自定义' }))
    await waitFor(() => expect(aiSettings.switchStyle).toHaveBeenCalledWith('custom'))
    // 当前无自定义描述 → 编辑器自动展开
    const textarea = await screen.findByPlaceholderText(
      '描述你希望 AI 伙伴的性格、语气和交流方式...'
    )
    fireEvent.change(textarea, { target: { value: '温柔耐心' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(aiSettings.updateCustomPrompt).toHaveBeenCalledWith('温柔耐心'))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('自定义描述已更新'))
    // 编辑器收起，展示已保存的描述
    await waitFor(() => expect(screen.getByText('温柔耐心')).toBeTruthy())
    expect(screen.queryByPlaceholderText('描述你希望 AI 伙伴的性格、语气和交流方式...')).toBeNull()

    // 重置性格（仅自定义风格显示）：二次确认后调接口，描述回到「未设置」
    fireEvent.click(screen.getByRole('button', { name: '重置性格' }))
    fireEvent.click(screen.getByRole('button', { name: '确定' }))
    await waitFor(() => expect(aiSettings.resetPersonality).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('性格描述已重置'))
    await waitFor(() => expect(screen.getByText('未设置')).toBeTruthy())
    expect(screen.queryByRole('button', { name: '重置性格' })).toBeTruthy()
  })
})
