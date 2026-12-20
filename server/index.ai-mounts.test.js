// server/index.js AI 助手挂载装配测试：/api/chat、/api/style、/api/memory 三个 router 经
// aiLimiter + 真实 authMiddleware/requireFullAccount 挂进全应用后的行为。
// 不连 MySQL、不调 DeepSeek（global.fetch 整体 stub 兜底并断言未被调用）、不绑端口。
// mock 策略与 index.test.js 相同（require.cache 注入 fake，CJS require 不走 vi.mock）。
//
// 覆盖点（对应恢复验收项）：
// - 三个 router 确已挂载：未登录 401（而非落到 /api 404 兜底）
// - 体验账号 → 403 code=TRIAL_FORBIDDEN（全三路由）
// - 未配置 DEEPSEEK_API_KEY → POST /api/chat 503 code=AI_NOT_CONFIGURED，不占额度、不落库
// - 账号级每日 10 次上限在装配层生效（429 code=DAILY_LIMIT_REACHED，limit=10）
// - aiLimiter 每 IP 每分钟 30 次在装配层生效，且只作用于 AI 挂载点

import { describe, it, expect, afterAll, beforeEach, vi } from 'vitest'
const express = require('express')
const supertest = require('supertest')
const jwt = require('jsonwebtoken')

// --- 1) 拦截顶层 listen：必须先于 require('./index') ---
express.application.listen = function () {
  // 不调用回调：runMigrations 与清理定时器不启动（零真实副作用）
  return { close() {}, unref() {} }
}

// --- 2) fake 模块注入 require.cache ---
const FIXED_CONFIG = {
  PORT: 3999,
  NODE_ENV: 'development',
  JWT_SECRET: 'test-jwt-secret-for-ai-mounts-smoke',
  JWT_ACCESS_EXPIRES: '30m',
  JWT_REFRESH_EXPIRES: '7d',
  BCRYPT_ROUNDS: 4,
  LOGIN_RATE_LIMIT_MAX: 5,
  REGISTER_RATE_LIMIT_MAX: 3,
  MAX_DEVICES_PER_USER: 2,
  TRUST_PROXY: 1, // 生产拓扑：nginx 前置，req.ip 取 X-Forwarded-For（aiLimiter 用例依赖）
  FRONTEND_URL: 'http://localhost:5173',
  ALLOWED_ORIGINS: '',
  // 测试专用占位 key（非真实凭据），拆开构造避免被密钥扫描误报；fetch 已 stub，不会外发
  DEEPSEEK_API_KEY: '',
  DEEPSEEK_API_BASE: 'https://invalid.test',
  DEEPSEEK_MODEL: 'test-model',
}
const FAKE_API_KEY = ['test', 'key'].join('-')

const mockExecute = vi.fn()
const mockQuery = vi.fn()
const fakePool = {
  execute: mockExecute,
  query: mockQuery,
  getConnection: () => Promise.reject(new Error('smoke test: DB 未接')),
}
const fakeLogger = {
  info: () => {},
  warn: () => {},
  error: () => {},
}

function injectCache(modulePath, exportsValue) {
  const resolved = require.resolve(modulePath)
  require.cache[resolved] = {
    id: resolved,
    filename: resolved,
    loaded: true,
    exports: exportsValue,
    paths: [],
    children: [],
  }
}
injectCache('./db', fakePool)
injectCache('./config', FIXED_CONFIG)
injectCache('./utils/logger', fakeLogger)

// --- 3) DeepSeek 出口整体封死：任何真实外发请求都会让本用例失败 ---
const blockedFetch = vi.fn(() => Promise.reject(new Error('blocked: test must not call DeepSeek')))
vi.stubGlobal('fetch', blockedFetch)

// --- 4) 此刻才装配全应用（所有路由/中间件按生产拓扑挂载）---
const app = require('./index')

// 与 utils/tokens.js signAccessToken 同形的 payload；authMiddleware 固定 HS256
function accessTokenCookie(payload) {
  return `lf_access_token=${jwt.sign(payload, FIXED_CONFIG.JWT_SECRET, { algorithm: 'HS256' })}`
}
const FULL_ACCOUNT_COOKIE = accessTokenCookie({ userId: 1, isGuest: false })
// 体验账号：token 内嵌未过期的 trialExp，authMiddleware 免查库直接放行到 requireFullAccount
const TRIAL_COOKIE = accessTokenCookie({
  userId: 2,
  isGuest: true,
  trialExp: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
})

const AI_PATHS = [
  ['get', '/api/chat/usage'],
  ['get', '/api/style'],
  ['get', '/api/memory'],
]

beforeEach(() => {
  mockExecute.mockReset().mockResolvedValue([[], []])
  mockQuery.mockReset().mockResolvedValue([[], []])
  blockedFetch.mockClear()
  FIXED_CONFIG.DEEPSEEK_API_KEY = ''
})

afterAll(() => {
  vi.unstubAllGlobals()
})

describe('AI 助手挂载（server/index.js 装配层）', () => {
  it('三个 router 已挂载：未登录 → 401「请先登录」（不是 /api 404 兜底）', async () => {
    for (const [method, path] of AI_PATHS) {
      const res = await supertest(app)[method](path)
      expect(res.status, `${method.toUpperCase()} ${path}`).toBe(401)
      expect(res.body.error, path).toBe('请先登录')
    }
    const chat = await supertest(app).post('/api/chat').send({ messages: [] })
    expect(chat.status).toBe(401)
  })

  it('体验账号 → 全部 AI 路由 403 code=TRIAL_FORBIDDEN，且不查库', async () => {
    for (const [method, path] of AI_PATHS) {
      const res = await supertest(app)[method](path).set('Cookie', TRIAL_COOKIE)
      expect(res.status, `${method.toUpperCase()} ${path}`).toBe(403)
      expect(res.body.code, path).toBe('TRIAL_FORBIDDEN')
    }
    const chat = await supertest(app)
      .post('/api/chat')
      .set('Cookie', TRIAL_COOKIE)
      .send({ messages: [{ role: 'user', content: 'hi' }] })
    expect(chat.status).toBe(403)
    expect(chat.body.code).toBe('TRIAL_FORBIDDEN')
    expect(mockExecute).not.toHaveBeenCalled()
    expect(blockedFetch).not.toHaveBeenCalled()
  })

  it('未配置 DEEPSEEK_API_KEY → POST /api/chat 503 code=AI_NOT_CONFIGURED：不占额度、不落库、不外发', async () => {
    const res = await supertest(app)
      .post('/api/chat')
      .set('Cookie', FULL_ACCOUNT_COOKIE)
      .send({ messages: [{ role: 'user', content: 'hi' }] })
    expect(res.status).toBe(503)
    expect(res.body.code).toBe('AI_NOT_CONFIGURED')
    expect(typeof res.body.error).toBe('string')
    expect(mockExecute).not.toHaveBeenCalled()
    expect(blockedFetch).not.toHaveBeenCalled()
  })

  it('账号级每日上限：库报「已满」→ 429 code=DAILY_LIMIT_REACHED limit=10，不外发', async () => {
    FIXED_CONFIG.DEEPSEEK_API_KEY = FAKE_API_KEY
    // mysql2 默认 CLIENT_FOUND_ROWS：已满时 ODKU 报 affectedRows=1（真实驱动取值）
    mockExecute.mockImplementation(async (sql) => {
      const s = String(sql)
      if (s.includes('SELECT count FROM ai_usage')) return [[{ count: 10 }], []]
      return [{ affectedRows: 1 }, []]
    })
    const res = await supertest(app)
      .post('/api/chat')
      .set('Cookie', FULL_ACCOUNT_COOKIE)
      .send({ messages: [{ role: 'user', content: 'hi' }] })
    expect(res.status).toBe(429)
    expect(res.body.code).toBe('DAILY_LIMIT_REACHED')
    expect(res.body.limit).toBe(10)
    expect(res.body.used).toBe(10)
    // 占位两步都走到，但没有落用户消息、没有外发
    expect(
      mockExecute.mock.calls.some(([sql]) => String(sql).includes('INSERT IGNORE INTO ai_usage'))
    ).toBe(true)
    expect(
      mockExecute.mock.calls.some(([sql]) => String(sql).includes('INSERT INTO chat_messages'))
    ).toBe(false)
    expect(blockedFetch).not.toHaveBeenCalled()
  })

  it('aiLimiter：同一 IP 一分钟内第 31 次 AI 请求 → 429；且不波及非 AI 路由', async () => {
    // TRUST_PROXY=1：req.ip 取 X-Forwarded-For 的客户端地址，用一个专属 IP 隔离本用例的计数
    const ip = '203.0.113.77'
    let last
    for (let i = 1; i <= 30; i++) {
      last = await supertest(app).get('/api/memory').set('X-Forwarded-For', ip)
      expect(last.status, `第 ${i} 次`).not.toBe(429)
    }
    const over = await supertest(app).get('/api/memory').set('X-Forwarded-For', ip)
    expect(over.status).toBe(429)
    expect(over.body.error).toBe('请求过于频繁，请稍后再试')
    // 同一 IP 的非 AI 路由不受 aiLimiter 影响（独立限流器实例）
    const other = await supertest(app).get('/api/auth/me').set('X-Forwarded-For', ip)
    expect(other.status).toBe(401)
    // 另一个 IP 的 AI 路由照常
    const otherIp = await supertest(app).get('/api/memory').set('X-Forwarded-For', '203.0.113.78')
    expect(otherIp.status).toBe(401)
  })
})
