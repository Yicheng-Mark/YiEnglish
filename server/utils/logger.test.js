// logger 测试：生产分支（无 transport）按 LOG_LEVEL 配置、缺省回退 info。
//
// 说明：开发分支（NODE_ENV !== 'production'）会创建 pino-pretty transport，
// 在 vitest 里拉起真实 worker 线程且无法优雅回收；而 vi.mock 拦不住 CJS 模块
// 内部的 require()（见 tokens.test.js 头部实测记录），mock pino 这条路也走不通。
// 因此只钉生产行为（pm2 线上跑的就是这条分支），开发分支留待真实进程验证。
import { describe, it, expect, vi } from 'vitest'

async function loadLogger() {
  vi.resetModules()
  return import('./logger')
}

describe('logger · 生产分支', () => {
  it('NODE_ENV=production：标准日志方法齐全，level 取 LOG_LEVEL', async () => {
    process.env.NODE_ENV = 'production'
    process.env.LOG_LEVEL = 'warn'
    const logger = await loadLogger()
    expect(typeof logger.default.info).toBe('function')
    expect(typeof logger.default.warn).toBe('function')
    expect(typeof logger.default.error).toBe('function')
    expect(logger.default.level).toBe('warn')
  })

  it('LOG_LEVEL 未设置时回退 info', async () => {
    process.env.NODE_ENV = 'production'
    delete process.env.LOG_LEVEL
    const logger = await loadLogger()
    expect(logger.default.level).toBe('info')
  })

  it('level 方法可调用不抛错（silent 级别验证调用链，避免污染测试输出）', async () => {
    process.env.NODE_ENV = 'production'
    process.env.LOG_LEVEL = 'silent'
    const logger = await loadLogger()
    expect(logger.default.level).toBe('silent')
    expect(() => {
      logger.default.info({ test: true }, 'hello')
      logger.default.warn('warn message')
      logger.default.error(new Error('boom'), 'error message')
    }).not.toThrow()
  })
})
