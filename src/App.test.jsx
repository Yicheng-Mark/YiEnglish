// @vitest-environment jsdom
// App 路由回归测试：404 兜底 + AI 助手路由 / 悬浮球入口（AI 助手 2026-12 恢复时一并回归）。
// 404 兜底：Layout 路由组末尾的 <Route path="*" element={<Navigate to="/word" replace />} />
// 修复前，未知路径在路由表里无任何匹配，整页空白。修复后已登录兜底 Navigate 到 /word；
// 未登录且认证开启时被 ProtectedRoute 先一步弹回 /login。
// AI 助手：/ai-assistant 路由恢复后，已登录访问该路径渲染 AI 聊天页（AI 助手下线期间
// 该路径曾被当作「存量书签」由 * 兜底回首页，该用例已随路由恢复改写）；
// AIAssistantGate 的显隐（localStorage 开关 + ai-visibility-change 事件 / 认证页 /
// 体验账号隐藏）在此覆盖。
// 环境说明：VITE_AUTH_ENABLED 各用例全部 vi.stubEnv 显式钉死，不依赖环境文件——
// 本地 .env.test.local 设了 false（auth 关闭形态），但该文件 gitignored、CI 没有，
// 依赖「套件默认」会让同一用例本地过 CI 必挂（CI 上 AUTH_ENABLED 求值为 true，
// 未登录被 ProtectedRoute 弹回 /login）。与 AuthContext.test/useProfileStore.test
// 的防御性钉法同源。stubEnv 只影响此后新求值的模块，afterEach 统一还原。
// 策略：vi.mock 掉全部 lazy 页面模块（App 内全部 lazyRetry 动态 import，含 AI 聊天页
// AIChatPage 与悬浮球 AICircleFloat）与 contexts/AuthContext（假 Provider + 假 useAuth，
// 身份由 hoisted authState 控制）；lib/ai-settings 保持真实——isAIAssistantHidden 只读
// localStorage，用例直接种 lingoforge_ai_hidden 驱动开关。
// Layout/PageLoading/ProtectedRoute/路由表本体保持真实——被测的就是真实路由结构。
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// 身份状态：测试内直接改写，假 AuthProvider 渲染时读取
const authState = vi.hoisted(() => ({ user: null, loading: false }))

vi.mock('./contexts/AuthContext', async () => {
  const React = await import('react')
  const Ctx = React.createContext(null)
  const value = () => ({
    user: authState.user,
    loading: authState.loading,
    setNavigator: () => {},
    login: async () => {},
    logout: async () => {},
  })
  return {
    AuthProvider: ({ children }) => <Ctx.Provider value={value()}>{children}</Ctx.Provider>,
    useAuth: () => React.useContext(Ctx) ?? value(),
    useAuthUser: () => React.useContext(Ctx) ?? value(),
    useAuthActions: () => ({ setNavigator: () => {} }),
  }
})

// lazy 页面全部换成带 testid 的占位（复刻真实契约：default 导出、渲染内容）
vi.mock('./pages/Home', () => ({ default: () => <div data-testid="page-home">词库首页</div> }))
vi.mock('./pages/WordBooks', () => ({ default: () => <div data-testid="page-wordbooks" /> }))
vi.mock('./pages/ChapterSelect', () => ({ default: () => <div data-testid="page-chapters" /> }))
vi.mock('./pages/Typing', () => ({ default: () => <div data-testid="page-typing" /> }))
vi.mock('./pages/Stats', () => ({ default: () => <div data-testid="page-stats" /> }))
vi.mock('./modules/reading', () => ({ default: () => <div data-testid="page-reading" /> }))
vi.mock('./modules/corpus', () => ({ default: () => <div data-testid="page-corpus" /> }))
vi.mock('./pages/PersonalCenter', () => ({ default: () => <div data-testid="page-profile" /> }))
vi.mock('./pages/Devices', () => ({ default: () => <div data-testid="page-devices" /> }))
vi.mock('./modules/learning-methods', () => ({
  default: () => <div data-testid="page-methods" />,
}))
vi.mock('./pages/ReviewSetup', () => ({ default: () => <div data-testid="page-review-setup" /> }))
vi.mock('./pages/ReviewQuiz', () => ({ default: () => <div data-testid="page-review-quiz" /> }))
vi.mock('./pages/Login', () => ({ default: () => <div data-testid="page-login">登录页</div> }))
vi.mock('./pages/Register', () => ({ default: () => <div data-testid="page-register" /> }))
vi.mock('./pages/Demo', () => ({ default: () => <div data-testid="page-demo" /> }))
vi.mock('./pages/Activate', () => ({ default: () => <div data-testid="page-activate" /> }))
vi.mock('./pages/Recover', () => ({ default: () => <div data-testid="page-recover" /> }))
vi.mock('./pages/demo/DemoLayout', () => ({
  default: () => <div data-testid="page-demo-layout" />,
}))
vi.mock('./pages/demo/DemoWord', () => ({ default: () => <div data-testid="page-demo-word" /> }))
vi.mock('./pages/demo/DemoReading', () => ({
  default: () => <div data-testid="page-demo-reading" />,
}))
vi.mock('./pages/demo/DemoCorpus', () => ({
  default: () => <div data-testid="page-demo-corpus" />,
}))
vi.mock('./pages/demo/DemoProfile', () => ({
  default: () => <div data-testid="page-demo-profile" />,
}))
vi.mock('./pages/Admin', () => ({ default: () => <div data-testid="page-admin" /> }))
vi.mock('./pages/AIChatPage', () => ({ default: () => <div data-testid="page-ai-chat" /> }))
// 悬浮球真实实现依赖 WordContext / chat-engine / 窗口尺寸，路由测试只验「闸门放行后
// 懒加载 chunk 渲染出来」，换成占位。工厂仅在懒加载真正发生时执行：用它判定
// 「闸门返回 null、chunk 根本没被加载」，比等一段时间再断言不存在更确定
const aiState = vi.hoisted(() => ({ floatLoaded: false }))
vi.mock('./components/AIAssistant/AICircleFloat', () => {
  aiState.floatLoaded = true
  return { default: () => <div data-testid="ai-circle-float" /> }
})

// 重依赖只替换目标函数，其余保持真实
vi.mock('./utils/idb.js', async (importOriginal) => ({
  ...(await importOriginal()),
  migrateFromLocalStorage: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('./utils/dictWordMap.js', async (importOriginal) => ({
  ...(await importOriginal()),
  loadWordIndex: vi.fn().mockResolvedValue({}),
}))

async function renderAppAt(path) {
  // App 模块含 lazyRetry 模块级缓存与 preloaded 标记，按仓库惯例每用例重进模块；
  // AUTH_ENABLED 在模块求值时读 import.meta.env，stubEnv 必须发生在本次 import 之前
  vi.resetModules()
  const { default: App } = await import('./App')
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
  aiState.floatLoaded = false
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('App · 404 兜底路由（回归：未知路径整页空白）', () => {
  it('认证开启且未登录：访问受保护路径被 ProtectedRoute 弹回 /login，渲染登录页而非空白', async () => {
    vi.stubEnv('VITE_AUTH_ENABLED', 'true')
    authState.user = null
    authState.loading = false
    await renderAppAt('/no/such/path')

    expect(await screen.findByTestId('page-login')).toBeTruthy()
    expect(screen.queryByTestId('page-home')).toBeNull()
  })

  it('认证开启且已登录：未知路径由 * 兜底 Navigate 到 /word，渲染首页而非空白', async () => {
    vi.stubEnv('VITE_AUTH_ENABLED', 'true')
    authState.user = { id: 1, username: 'zyc', nickname: '学习者' }
    authState.loading = false
    await renderAppAt('/no/such/path')

    expect(await screen.findByTestId('page-home')).toBeTruthy()
    // 兜底跳转后落在 Layout 内（顶栏品牌仍渲染），页面不是裸内容
    expect(screen.getByText('Yi English')).toBeTruthy()
  })

  it('认证关闭：未知深层路径同样兜底到 /word，不白屏', async () => {
    vi.stubEnv('VITE_AUTH_ENABLED', 'false')
    authState.user = null
    authState.loading = false
    await renderAppAt('/no/such/path')

    expect(await screen.findByTestId('page-home')).toBeTruthy()
  })
})

describe('App · AI 助手路由与悬浮球入口（AI 助手恢复回归）', () => {
  it('认证开启且未登录：访问 /ai-assistant 被 ProtectedRoute 弹回 /login', async () => {
    vi.stubEnv('VITE_AUTH_ENABLED', 'true')
    authState.user = null
    authState.loading = false
    await renderAppAt('/ai-assistant')

    expect(await screen.findByTestId('page-login')).toBeTruthy()
    expect(screen.queryByTestId('page-ai-chat')).toBeNull()
  })

  it('认证开启且已登录：访问 /ai-assistant 渲染 AI 聊天页（不再由 * 兜底回首页）', async () => {
    vi.stubEnv('VITE_AUTH_ENABLED', 'true')
    authState.user = { id: 1, username: 'zyc', nickname: '学习者' }
    authState.loading = false
    await renderAppAt('/ai-assistant')

    expect(await screen.findByTestId('page-ai-chat')).toBeTruthy()
    // 全屏沉浸（Layout 对 /ai-assistant 的特判）：顶栏品牌与底部导航都不渲染，页面自带返回键；
    // 且未被兜底跳走
    expect(screen.queryByText('Yi English')).toBeNull()
    expect(screen.queryAllByRole('navigation')).toHaveLength(0)
    expect(screen.queryByTestId('page-home')).toBeNull()
  })

  it('悬浮球默认隐藏（未在个人中心开启）；ai-visibility-change 开启后懒加载渲染', async () => {
    vi.stubEnv('VITE_AUTH_ENABLED', 'true')
    authState.user = { id: 1, username: 'zyc', nickname: '学习者' }
    authState.loading = false
    await renderAppAt('/word')
    expect(await screen.findByTestId('page-home')).toBeTruthy()
    // isAIAssistantHidden 默认 true（仅 localStorage 显式 "false" 视为显示）：
    // 闸门返回 null，悬浮球 chunk 根本未被加载
    expect(aiState.floatLoaded).toBe(false)
    expect(screen.queryByTestId('ai-circle-float')).toBeNull()

    // 个人中心开关：写 localStorage 并广播事件 → 闸门放行，悬浮球 chunk 懒加载渲染
    localStorage.setItem('lingoforge_ai_hidden', 'false')
    act(() => {
      window.dispatchEvent(new Event('ai-visibility-change'))
    })
    expect(await screen.findByTestId('ai-circle-float')).toBeTruthy()
    expect(aiState.floatLoaded).toBe(true)
  })

  it('悬浮球已开启：体验账号（isTrial）在非沙箱页仍隐藏——AI 为正式账号功能', async () => {
    vi.stubEnv('VITE_AUTH_ENABLED', 'true')
    authState.user = { id: 2, username: 'trialer', nickname: '体验用户', isTrial: true }
    authState.loading = false
    localStorage.setItem('lingoforge_ai_hidden', 'false')
    // /stats 不套 TrialGuard（体验账号可达，且不是认证页/沙箱路径），
    // 闸门只能靠 user.isTrial 这一条隐藏
    await renderAppAt('/stats')

    expect(await screen.findByTestId('page-stats')).toBeTruthy()
    expect(aiState.floatLoaded).toBe(false)
    expect(screen.queryByTestId('ai-circle-float')).toBeNull()
  })

  it('悬浮球已开启：认证页（/login）隐藏', async () => {
    vi.stubEnv('VITE_AUTH_ENABLED', 'true')
    authState.user = null
    authState.loading = false
    localStorage.setItem('lingoforge_ai_hidden', 'false')
    await renderAppAt('/login')

    expect(await screen.findByTestId('page-login')).toBeTruthy()
    expect(aiState.floatLoaded).toBe(false)
    expect(screen.queryByTestId('ai-circle-float')).toBeNull()
  })

  it('悬浮球已开启：已登录正式账号在主应用页渲染悬浮球', async () => {
    vi.stubEnv('VITE_AUTH_ENABLED', 'true')
    authState.user = { id: 1, username: 'zyc', nickname: '学习者' }
    authState.loading = false
    localStorage.setItem('lingoforge_ai_hidden', 'false')
    await renderAppAt('/stats')

    expect(await screen.findByTestId('page-stats')).toBeTruthy()
    expect(await screen.findByTestId('ai-circle-float')).toBeTruthy()
  })
})
