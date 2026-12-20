// server/config 环境解析测试：dotenv 路径选择（server/.env 优先于仓库根 .env.local）、
// 各项默认值、BCRYPT_ROUNDS/TRUST_PROXY/MAX_DEVICES_PER_USER 的取值收敛
// （显式 0 保留 vs 回退默认）。
// server/ 下 CJS 模块被 vitest 外置为原生 require，vi.mock 不生效——按
// settings.test.js 惯例用 require.cache 注入假 dotenv；fs 为内置模块不可注入，
// 仅在同步加载窗口内替换 existsSync 属性。每用例清 require.cache 重载做全新求值，
// 结束后恢复 process.env。
import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest'

const path = require('path')
const fs = require('fs')

const dotenvConfig = vi.fn()

function injectCache(modulePath, exports) {
  const resolved = require.resolve(modulePath)
  const previous = require.cache[resolved]
  require.cache[resolved] = {
    id: resolved,
    filename: resolved,
    loaded: true,
    exports,
    paths: [],
    children: [],
  }
  return previous
}

function restoreCache(modulePath, previous) {
  const resolved = require.resolve(modulePath)
  if (previous) require.cache[resolved] = previous
  else delete require.cache[resolved]
}

const previousDotenv = injectCache('dotenv', { config: dotenvConfig })

function loadConfig() {
  const resolved = require.resolve('./config')
  delete require.cache[resolved]
  return require('./config')
}

// 只在同步加载窗口内替换 fs.existsSync，加载完立即还原
function loadConfigWithExistsSync(value) {
  const original = fs.existsSync
  fs.existsSync = () => value
  try {
    return loadConfig()
  } finally {
    fs.existsSync = original
  }
}

const ENV_KEYS = [
  'PORT',
  'DB_HOST',
  'DB_PORT',
  'DB_USER',
  'DB_PASSWORD',
  'DB_NAME',
  'DEEPSEEK_API_KEY',
  'DEEPSEEK_API_BASE',
  'DEEPSEEK_MODEL',
  'FRONTEND_URL',
  'ALLOWED_ORIGINS',
  'NODE_ENV',
  'JWT_SECRET',
  'JWT_ACCESS_EXPIRES',
  'JWT_REFRESH_EXPIRES',
  'BCRYPT_ROUNDS',
  'MAX_DEVICES_PER_USER',
  'TRUST_PROXY',
]

let savedEnv

beforeEach(() => {
  savedEnv = {}
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key]
    delete process.env[key]
  }
  dotenvConfig.mockClear()
})

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key]
    else process.env[key] = savedEnv[key]
  }
})

afterAll(() => {
  restoreCache('dotenv', previousDotenv)
})

describe('server/config 环境解析', () => {
  it('全部环境变量缺省 → 内置默认值', () => {
    const config = loadConfig()
    expect(config).toMatchObject({
      PORT: 3001,
      DB_HOST: 'localhost',
      DB_PORT: 3306,
      DB_USER: 'root',
      DB_PASSWORD: '',
      DB_NAME: 'lingoforge',
      DEEPSEEK_API_KEY: '',
      DEEPSEEK_API_BASE: 'https://api.deepseek.com',
      DEEPSEEK_MODEL: 'deepseek-flash',
      FRONTEND_URL: 'http://localhost:5173',
      ALLOWED_ORIGINS: '',
      NODE_ENV: 'development',
      JWT_ACCESS_EXPIRES: '30m',
      JWT_REFRESH_EXPIRES: '7d',
      BCRYPT_ROUNDS: 12,
      MAX_DEVICES_PER_USER: 2,
      TRUST_PROXY: 1,
      LOGIN_RATE_LIMIT_WINDOW: 15 * 60 * 1000,
      LOGIN_RATE_LIMIT_MAX: 5,
      REGISTER_RATE_LIMIT_WINDOW: 60 * 60 * 1000,
      REGISTER_RATE_LIMIT_MAX: 3,
    })
    expect(config.JWT_SECRET).toBeUndefined()
  })

  it('显式环境变量覆盖默认值（PORT 原样字符串、DB_PORT 数值化、JWT_SECRET 透传）', () => {
    process.env.PORT = '4001'
    process.env.DB_HOST = 'db.internal'
    process.env.DB_PORT = '3307'
    process.env.DB_NAME = 'lingoforge_test'
    process.env.JWT_SECRET = 'unit-test-secret-placeholder'
    process.env.JWT_ACCESS_EXPIRES = '15m'
    process.env.NODE_ENV = 'production'
    process.env.FRONTEND_URL = 'https://example.com'
    process.env.ALLOWED_ORIGINS = 'https://a.com,https://b.com'

    const config = loadConfig()
    // PORT 无 parseInt：env 里是字符串就原样透传（app.listen 两者都接受）
    expect(config.PORT).toBe('4001')
    expect(config.DB_HOST).toBe('db.internal')
    expect(config.DB_PORT).toBe(3307)
    expect(config.DB_NAME).toBe('lingoforge_test')
    expect(config.JWT_SECRET).toBe('unit-test-secret-placeholder')
    expect(config.JWT_ACCESS_EXPIRES).toBe('15m')
    expect(config.NODE_ENV).toBe('production')
    expect(config.FRONTEND_URL).toBe('https://example.com')
    expect(config.ALLOWED_ORIGINS).toBe('https://a.com,https://b.com')
  })

  it('BCRYPT_ROUNDS：合法数字生效，非法值回退 12（0 同样回退——与 MAX_DEVICES 的显式 0 语义不同）', () => {
    process.env.BCRYPT_ROUNDS = '10'
    expect(loadConfig().BCRYPT_ROUNDS).toBe(10)

    process.env.BCRYPT_ROUNDS = 'abc'
    expect(loadConfig().BCRYPT_ROUNDS).toBe(12)

    // parseInt('0') === 0 为 falsy，被 `|| 12` 吞掉——bcrypt 轮数 0 本就非法，回退安全
    process.env.BCRYPT_ROUNDS = '0'
    expect(loadConfig().BCRYPT_ROUNDS).toBe(12)
  })

  it('MAX_DEVICES_PER_USER：显式 0 保留（不限设备），负数/非法回退 2', () => {
    process.env.MAX_DEVICES_PER_USER = '5'
    expect(loadConfig().MAX_DEVICES_PER_USER).toBe(5)

    // 回归：显式设 0 不能被默认值吞掉
    process.env.MAX_DEVICES_PER_USER = '0'
    expect(loadConfig().MAX_DEVICES_PER_USER).toBe(0)

    process.env.MAX_DEVICES_PER_USER = '-1'
    expect(loadConfig().MAX_DEVICES_PER_USER).toBe(2)

    process.env.MAX_DEVICES_PER_USER = 'abc'
    expect(loadConfig().MAX_DEVICES_PER_USER).toBe(2)
  })

  it('TRUST_PROXY：显式 0 保留，负数/非法回退 1', () => {
    process.env.TRUST_PROXY = '3'
    expect(loadConfig().TRUST_PROXY).toBe(3)

    process.env.TRUST_PROXY = '0'
    expect(loadConfig().TRUST_PROXY).toBe(0)

    process.env.TRUST_PROXY = '-1'
    expect(loadConfig().TRUST_PROXY).toBe(1)

    process.env.TRUST_PROXY = 'yes'
    expect(loadConfig().TRUST_PROXY).toBe(1)
  })

  it('dotenv 路径：server/.env 存在时优先，否则回退仓库根 .env.local', () => {
    loadConfigWithExistsSync(true)
    expect(dotenvConfig).toHaveBeenCalledTimes(1)
    expect(dotenvConfig).toHaveBeenCalledWith({ path: path.resolve(__dirname, '.env') })

    loadConfigWithExistsSync(false)
    expect(dotenvConfig).toHaveBeenCalledTimes(2)
    expect(dotenvConfig).toHaveBeenLastCalledWith({
      path: path.resolve(__dirname, '..', '.env.local'),
    })
  })
})
