// @vitest-environment jsdom
// App 404 兜底路由回归测试：Layout 路由组末尾的 <Route path="*" element={<Navigate to="/word" replace />} />
// 修复前，未知路径（如 AI 助手下线后的存量书签 /ai-assistant）在路由表里无任何匹配，
// 整页空白。修复后已登录兜底 Navigate 到 /word；未登录且认证开启时被 ProtectedRoute
// 先一步弹回 /login。
// 环境说明：VITE_AUTH_ENABLED 三个用例全部 vi.stubEnv 显式钉死，不依赖环境文件——
// 本地 .env.test.local 设了 false（auth 关闭形态），但该文件 gitignored、CI 没有，
// 依赖「套件默认」会让同一用例本地过 CI 必挂（CI 上 AUTH_ENABLED 求值为 true，
// 未登录被 ProtectedRoute 弹回 /login）。与 AuthContext.test/useProfileStore.test
// 的防御性钉法同源。stubEnv 只影响此后新求值的模块，afterEach 统一还原。
// 策略：vi.mock 掉全部 lazy 页面模块（App 内 24 个 lazyRetry 动态 import）与
// contexts/AuthContext（假 Provider + 假 useAuth，身份由 hoisted authState 控制），
// Layout/PageLoading/ProtectedRoute/路由表本体保持真实——被测的就是真实路由结构。
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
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
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('App · 404 兜底路由（回归：未知路径整页空白）', () => {
  it('认证开启且未登录：访问 /ai-assistant 被 ProtectedRoute 弹回 /login，渲染登录页而非空白', async () => {
    vi.stubEnv('VITE_AUTH_ENABLED', 'true')
    authState.user = null
    authState.loading = false
    await renderAppAt('/ai-assistant')

    // 修复前 /ai-assistant 无任何路由匹配 → Routes 渲染 null，整页空白，
    // 此 findBy 必超时失败
    expect(await screen.findByTestId('page-login')).toBeTruthy()
    expect(screen.queryByTestId('page-home')).toBeNull()
  })

  it('认证开启且已登录：访问 /ai-assistant 由 * 兜底 Navigate 到 /word，渲染首页而非空白', async () => {
    vi.stubEnv('VITE_AUTH_ENABLED', 'true')
    authState.user = { id: 1, username: 'zyc', nickname: '学习者' }
    authState.loading = false
    await renderAppAt('/ai-assistant')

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
