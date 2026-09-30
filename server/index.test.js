// server/index.js 装配冒烟测试：不连 MySQL、不真绑服务端口。
//
// mock 策略（沿用 server 路由测试的 require.cache 注入惯例，CJS require 不走 vi.mock）：
//   - ../db、../config、../utils/logger 注入 fake —— index.js 顶层的 JWT_SECRET 守卫
//     （无 secret 会 process.exit(1)，CI 无 .env.local 必炸）与所有路由的 db 依赖全部接管
//   - express.application.listen 替换为 no-op 且不触发回调 —— 不绑 3001 端口，
//     回调里的 runMigrations 与 6h/24h 清理定时器也随之不启动（零真实副作用）
//   - index.js 末尾新增 module.exports = app（主模块启动时无副作用），supertest 拿到装配产物
//
// supertest 内部自建 http.createServer 并 listen(0)（临时端口），与全部现有路由测试同款。
// 断言只做装配级冒烟：未知 API 404 兜底、静态词库路径封死、helmet/cors 头、
// 路由挂载 + 真实 authMiddleware 接通一条。

import { describe, it, expect } from 'vitest'
const express = require('express')
const supertest = require('supertest')

// --- 1) 拦截顶层 listen：必须先于 require('./index') ---
express.application.listen = function () {
  // 返回裸对象即可：本测试从不 close；不调用回调（迁移/定时器不启动）
  return { close() {}, unref() {} }
}

// --- 2) fake 模块注入 require.cache ---
const FIXED_CONFIG = {
  PORT: 3999, // 占位：listen 已被拦截，不会绑定
  NODE_ENV: 'development',
  JWT_SECRET: 'test-jwt-secret-for-index-smoke',
  JWT_ACCESS_EXPIRES: '30m',
  JWT_REFRESH_EXPIRES: '7d',
  BCRYPT_ROUNDS: 4,
  LOGIN_RATE_LIMIT_MAX: 5,
  REGISTER_RATE_LIMIT_MAX: 3,
  MAX_DEVICES_PER_USER: 2,
  TRUST_PROXY: 1,
  FRONTEND_URL: 'http://localhost:5173',
  ALLOWED_ORIGINS: '',
}
const fakePool = {
  execute: () => Promise.resolve([[], []]),
  query: () => Promise.resolve([[], []]),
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

// --- 3) 此刻才装配全应用（所有路由/中间件按生产拓扑挂载）---
const app = require('./index')

describe('server/index.js 装配冒烟', () => {
  it('未知 API 路径 → 404 { error: "API not found" }（不落进 SPA 通配，掩盖前端调用错误）', async () => {
    const res = await supertest(app).get('/api/definitely-not-a-route')
    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'API not found' })
  })

  it('静态词库路径一律 404：词库数据只经认证接口 /api/dictionaries 下发（与 deploy/nginx.conf 封禁规则对称的兜底）', async () => {
    const res = await supertest(app).get('/dictionaries/cet4.json')
    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'Not found' })
  })

  it('helmet 安全头已挂载（X-Content-Type-Options 等）', async () => {
    const res = await supertest(app).get('/api/nope')
    expect(res.headers['x-content-type-options']).toBe('nosniff')
    // helmet 其余默认头各抽一个，防整段中间件被误删
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN')
    expect(res.headers['referrer-policy']).toBe('no-referrer')
  })

  it('cors：白名单 Origin 回显 + allow-credentials（cookie 跨端口携带的前提）', async () => {
    const res = await supertest(app).get('/api/nope').set('Origin', FIXED_CONFIG.FRONTEND_URL)
    expect(res.headers['access-control-allow-origin']).toBe(FIXED_CONFIG.FRONTEND_URL)
    expect(res.headers['access-control-allow-credentials']).toBe('true')
  })

  it('路由挂载生效：/api/auth/me 未登录 → 401「请先登录」（auth router + 真实 authMiddleware 接通）', async () => {
    const res = await supertest(app).get('/api/auth/me')
    expect(res.status).toBe(401)
    expect(res.body.error).toBe('请先登录')
  })

  it('express.json 已挂载：POST /api/client-error 收 JSON body → 204（全链路：限流器 + 路由 + logger）', async () => {
    const res = await supertest(app)
      .post('/api/client-error')
      .send({ type: 'error', message: 'smoke' })
    expect(res.status).toBe(204)
  })
})
