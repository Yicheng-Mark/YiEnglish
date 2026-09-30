// requireAdmin 中间件单测：直接调用中间件函数（不经 express 装配），
// mock 池注入沿用 server 路由测试惯例（require.cache 注入，CJS require 不走 vi.mock）。
// 覆盖四条路径：admin 放行 / 非 admin 404 / 用户行不存在 404 / 查库抛错 next(err)。

import { describe, it, expect, beforeEach, vi } from 'vitest'

const mockExecute = vi.fn()
const fakePool = { execute: mockExecute }

const dbPath = require.resolve('../db')
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: fakePool,
  paths: [],
  children: [],
}

const requireAdmin = require('./requireAdmin')

function makeCtx() {
  return {
    req: { userId: 42 },
    res: {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    },
    next: vi.fn(),
  }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('requireAdmin 中间件', () => {
  it('is_admin=1 → next() 放行且不写响应；按主键参数化查库（无拼接）', async () => {
    mockExecute.mockResolvedValue([[{ is_admin: 1 }], []])
    const { req, res, next } = makeCtx()
    await requireAdmin(req, res, next)

    expect(next).toHaveBeenCalledTimes(1)
    expect(next).toHaveBeenCalledWith() // 无 err
    expect(res.status).not.toHaveBeenCalled()
    expect(res.json).not.toHaveBeenCalled()
    expect(mockExecute).toHaveBeenCalledTimes(1)
    expect(mockExecute).toHaveBeenCalledWith('SELECT is_admin FROM users WHERE id = ?', [42])
  })

  it('is_admin=0（权限已收回）→ 404 Not found，不暴露管理端点存在', async () => {
    mockExecute.mockResolvedValue([[{ is_admin: 0 }], []])
    const { req, res, next } = makeCtx()
    await requireAdmin(req, res, next)

    expect(res.status).toHaveBeenCalledWith(404)
    expect(res.json).toHaveBeenCalledWith({ error: 'Not found' })
    expect(next).not.toHaveBeenCalled()
  })

  it('用户行不存在（空结果集，如并发删除）→ 404 Not found', async () => {
    mockExecute.mockResolvedValue([[], []])
    const { req, res, next } = makeCtx()
    await requireAdmin(req, res, next)

    expect(res.status).toHaveBeenCalledWith(404)
    expect(res.json).toHaveBeenCalledWith({ error: 'Not found' })
    expect(next).not.toHaveBeenCalled()
  })

  it('查库抛错 → next(err) 交给全局 errorHandler（不吞错、不就地 500）', async () => {
    const dbErr = new Error('connect ECONNREFUSED')
    mockExecute.mockRejectedValue(dbErr)
    const { req, res, next } = makeCtx()
    await requireAdmin(req, res, next)

    expect(next).toHaveBeenCalledTimes(1)
    expect(next).toHaveBeenCalledWith(dbErr)
    expect(res.status).not.toHaveBeenCalled()
  })
})
