// style 路由测试：POST 可选字段校验与 PATCH 标准一致（回归：POST 曾是绕过口）。
// requireFullAccount 用真实实现，fake auth 按 currentAuth 盖章 isGuest 切换体验/正式身份。

import { describe, it, expect, beforeEach, vi } from 'vitest'
const express = require('express')
const supertest = require('supertest')

const USER_ID = 1

let currentAuth = { userId: USER_ID, isGuest: false }
const fakeAuthMiddleware = (req, res, next) => {
  req.userId = currentAuth.userId
  req.isGuest = currentAuth.isGuest
  next()
}

const mockExecute = vi.fn()
const fakePool = { execute: mockExecute }

function injectFakeModule(relPath, exports) {
  const resolved = require.resolve(relPath)
  require.cache[resolved] = {
    id: resolved,
    filename: resolved,
    loaded: true,
    exports,
    paths: [],
    children: [],
  }
}

injectFakeModule('../db', fakePool)
injectFakeModule('../middleware/auth', fakeAuthMiddleware)

const styleRouter = require('./style')

function makeApp() {
  const app = express()
  app.use(express.json())
  app.use('/api/style', styleRouter)
  app.use((err, req, res, _next) => {
    res.status(err.status || 500).json({ error: err.message || '服务器错误' })
  })
  return app
}

beforeEach(() => {
  mockExecute.mockReset()
  currentAuth = { userId: USER_ID, isGuest: false }
  mockExecute.mockImplementation(async (sql, params) => {
    if (String(sql).includes('style_modes')) {
      // 只把 teacher 视为有效风格，模拟 WHERE style_key = ? 的行为
      return params[0] === 'teacher'
        ? [[{ style_key: 'teacher', name: '教师', avatar: 'a.png' }], []]
        : [[], []]
    }
    return [[], []]
  })
})

function upsertCall() {
  return mockExecute.mock.calls.find(([sql]) =>
    String(sql).includes('INSERT INTO user_style_settings')
  )
}

describe('体验账号（requireFullAccount 真实逻辑）', () => {
  it('GET /api/style → 403 code=TRIAL_FORBIDDEN，不查库', async () => {
    currentAuth = { userId: USER_ID, isGuest: true }
    const res = await supertest(makeApp()).get('/api/style')
    expect(res.status).toBe(403)
    expect(res.body.code).toBe('TRIAL_FORBIDDEN')
    expect(res.body.error).toMatch(/正式账号/)
    expect(mockExecute).not.toHaveBeenCalled()
  })

  it('全部写入口（POST / · PATCH /name,/gender,/custom-prompt · POST /reset,/reset-personality）同样 403', async () => {
    currentAuth = { userId: USER_ID, isGuest: true }
    const requests = [
      ['post', '/api/style', { styleKey: 'teacher' }],
      ['patch', '/api/style/name', { customName: '小明' }],
      ['patch', '/api/style/gender', { gender: 'male' }],
      ['patch', '/api/style/custom-prompt', { customPrompt: 'x' }],
      ['post', '/api/style/reset', null],
      ['post', '/api/style/reset-personality', null],
    ]
    for (const [method, path, body] of requests) {
      const req = supertest(makeApp())[method](path)
      if (body) req.send(body)
      const res = await req
      expect(res.status).toBe(403)
      expect(res.body.code).toBe('TRIAL_FORBIDDEN')
    }
    expect(mockExecute).not.toHaveBeenCalled()
  })
})

describe('POST /api/style · styleKey 类型与长度校验', () => {
  it('styleKey 为对象 → 400，不进查询（回归：truthy 对象进查询参数曾触发驱动层 500）', async () => {
    const res = await supertest(makeApp())
      .post('/api/style')
      .send({ styleKey: { $ne: '' } })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('styleKey 不能为空')
    expect(mockExecute).not.toHaveBeenCalled()
  })

  it('styleKey 为数字 → 400', async () => {
    const res = await supertest(makeApp()).post('/api/style').send({ styleKey: 123 })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('styleKey 不能为空')
    expect(mockExecute).not.toHaveBeenCalled()
  })

  it('styleKey 超过 30 字符（列宽 VARCHAR(30)）→ 400「无效的风格」，不进查询', async () => {
    const res = await supertest(makeApp())
      .post('/api/style')
      .send({ styleKey: 'x'.repeat(31) })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('无效的风格')
    expect(mockExecute).not.toHaveBeenCalled()
  })

  it('styleKey 首尾空白被裁掉后再校验，响应回传库内规范 key', async () => {
    const res = await supertest(makeApp()).post('/api/style').send({ styleKey: '  teacher ' })
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ styleKey: 'teacher', name: '教师', avatar: 'a.png' })
    // 白名单查询用的是裁剪后的值
    expect(mockExecute.mock.calls[0][1]).toEqual(['teacher'])
  })

  it('无 body → 400，而非 500（回归：Express 5 下 req.body 为 undefined）', async () => {
    const res = await supertest(makeApp()).post('/api/style')
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('styleKey 不能为空')
  })
})

describe('PATCH 入口 · 无 body → 400 而非 500', () => {
  it('PATCH /name 无 body → 400「名称不能为空」', async () => {
    const res = await supertest(makeApp()).patch('/api/style/name')
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('名称不能为空')
  })

  it('PATCH /gender 无 body → 400「性别值无效」', async () => {
    const res = await supertest(makeApp()).patch('/api/style/gender')
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('性别值无效')
  })

  it('PATCH /custom-prompt 无 body → 400「customPrompt 必须是字符串」', async () => {
    const res = await supertest(makeApp()).patch('/api/style/custom-prompt')
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('customPrompt 必须是字符串')
  })
})

describe('POST /api/style · 可选字段校验与 PATCH 同标', () => {
  it('customName 超过 12 字符 → 400', async () => {
    const res = await supertest(makeApp())
      .post('/api/style')
      .send({ styleKey: 'teacher', customName: 'a'.repeat(13) })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('名称不能超过12个字符')
    expect(upsertCall()).toBeUndefined()
  })

  it('customName 非字符串 → 400', async () => {
    const res = await supertest(makeApp())
      .post('/api/style')
      .send({ styleKey: 'teacher', customName: 123 })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('名称不能为空')
  })

  it('合法 customName 去除首尾空白后入库', async () => {
    const res = await supertest(makeApp())
      .post('/api/style')
      .send({ styleKey: 'teacher', customName: '  小明  ' })
    expect(res.status).toBe(200)
    expect(upsertCall()[1]).toEqual([USER_ID, 'teacher', '小明', null])
  })

  it('gender 不在白名单 → 400（回归：POST 曾不校验）', async () => {
    const res = await supertest(makeApp())
      .post('/api/style')
      .send({ styleKey: 'teacher', gender: 'attack"\'; DROP TABLE' })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('性别值无效')
    expect(upsertCall()).toBeUndefined()
  })

  it('合法 gender 入库；两个可选字段都不传时保持 null', async () => {
    const ok = await supertest(makeApp())
      .post('/api/style')
      .send({ styleKey: 'teacher', gender: 'male' })
    expect(ok.status).toBe(200)
    expect(upsertCall()[1]).toEqual([USER_ID, 'teacher', null, 'male'])

    mockExecute.mockClear()
    const bare = await supertest(makeApp()).post('/api/style').send({ styleKey: 'teacher' })
    expect(bare.status).toBe(200)
    expect(upsertCall()[1]).toEqual([USER_ID, 'teacher', null, null])
  })

  it('styleKey 不存在 → 400', async () => {
    const res = await supertest(makeApp()).post('/api/style').send({ styleKey: 'nope' })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('无效的风格')
  })
})
