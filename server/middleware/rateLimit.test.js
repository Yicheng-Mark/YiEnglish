// DB 限流（login/register 维度）单元测试：checkLoginRateLimit / checkRegisterRateLimit /
// logAttempt / cleanupStaleAttempts。db、config 注入 fake（require.cache 方式）。

import { describe, it, expect, beforeEach, vi } from 'vitest'

const FIXED_CONFIG = {
  LOGIN_RATE_LIMIT_MAX: 5,
  REGISTER_RATE_LIMIT_MAX: 3,
}

const mockExecute = vi.fn()
const fakePool = { execute: mockExecute }

function injectCache(modulePath, exports) {
  const resolved = require.resolve(modulePath)
  require.cache[resolved] = {
    id: resolved,
    filename: resolved,
    loaded: true,
    exports,
    paths: [],
    children: [],
  }
}
injectCache('../db', fakePool)
injectCache('../config', FIXED_CONFIG)

const {
  checkLoginRateLimit,
  checkRegisterRateLimit,
  logAttempt,
  cleanupStaleAttempts,
} = require('./rateLimit')

// execute 按 SQL 形状/参数分发：login (用户名,IP) 对维度 / login IP 维度 / register 维度
// （register 的标识只出现在绑定参数 `register:<ip>` 中，SQL 字符串不含它）。
// IP 维度查询含 identifier NOT LIKE（排除 demo_redeem:/register:/recover: 功能行），
// 用它与对维度查询的 identifier = ? 区分
function setCounts({ loginPair = 0, loginIp = 0, register = 0 } = {}) {
  mockExecute.mockImplementation(async (sql, params) => {
    const s = String(sql)
    if (s.includes('identifier = ?') && s.includes('ip_address')) return [[{ cnt: loginPair }], []]
    if (s.includes('identifier NOT LIKE')) return [[{ cnt: loginIp }], []]
    if (s.includes('ip_address')) return [[{ cnt: loginIp }], []]
    if (Array.isArray(params) && String(params[0]).startsWith('register:')) {
      return [[{ cnt: register }], []]
    }
    return [[{ cnt: loginPair }], []]
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mockExecute.mockResolvedValue([[{ cnt: 0 }], []])
})

describe('checkLoginRateLimit', () => {
  it('同 (用户名, IP) 对失败次数达上限 → 抛 429', async () => {
    setCounts({ loginPair: 5 })
    await expect(checkLoginRateLimit('alice', '1.1.1.1')).rejects.toMatchObject({ status: 429 })
  })

  it('IP 维度失败次数达 4 倍上限 → 抛 429', async () => {
    setCounts({ loginPair: 0, loginIp: 20 })
    await expect(checkLoginRateLimit('alice', '1.1.1.1')).rejects.toMatchObject({ status: 429 })
  })

  it('均低于阈值 → 正常放行（两次查询）', async () => {
    setCounts({ loginPair: 4, loginIp: 19 })
    await expect(checkLoginRateLimit('alice', '1.1.1.1')).resolves.toBeUndefined()
    expect(mockExecute).toHaveBeenCalledTimes(2)
  })

  it('攻击者 IP 烧光名额不影响其他 IP 上的同名用户（按对计数防针对性锁号 DoS）', async () => {
    // 攻击者从 2.2.2.2 对 alice 连发 5 次失败 → 该 (alice, 2.2.2.2) 对已被锁；
    // 受害者本人从 9.9.9.9 登录 alice 不受影响。
    // 旧实现只按 identifier 计数：受害者会被同一计数连带锁死（本用例在旧代码下必失败）。
    mockExecute.mockImplementation(async (sql, params) => {
      const s = String(sql)
      if (s.includes('identifier = ?') && s.includes('ip_address')) {
        const cnt = params[0] === 'alice' && params[1] === '2.2.2.2' ? 5 : 0
        return [[{ cnt }], []]
      }
      return [[{ cnt: 0 }], []]
    })
    await expect(checkLoginRateLimit('alice', '2.2.2.2')).rejects.toMatchObject({ status: 429 })
    await expect(checkLoginRateLimit('alice', '9.9.9.9')).resolves.toBeUndefined()
  })

  it('IP 维度不计 demo_redeem:/register:/recover: 功能行（NAT 出口防误锁，回归）', async () => {
    // 修复前：demo 兑换的每日/终身/已体验拒绝都写 failure 行，且 IP 维度查询不筛
    // identifier——NAT 出口 15min 累计 20 条即锁死全出口的 login/register/recover
    let ipDimSql = null
    mockExecute.mockImplementation(async (sql) => {
      const s = String(sql)
      if (s.includes('identifier = ?')) return [[{ cnt: 0 }], []]
      if (s.includes('identifier NOT LIKE')) {
        ipDimSql = s
        return [[{ cnt: 0 }], []]
      }
      return [[{ cnt: 0 }], []]
    })
    await expect(checkLoginRateLimit('alice', '1.1.1.1')).resolves.toBeUndefined()
    expect(ipDimSql).toContain("NOT LIKE 'demo_redeem:%'")
    expect(ipDimSql).toContain("NOT LIKE 'register:%'")
    expect(ipDimSql).toContain("NOT LIKE 'recover:%'")
  })
})

describe('checkRegisterRateLimit', () => {
  it('注册维度达上限 → 抛 429', async () => {
    setCounts({ register: 3 })
    await expect(checkRegisterRateLimit('1.1.1.1')).rejects.toMatchObject({ status: 429 })
  })

  it('低于阈值 → 放行', async () => {
    setCounts({ register: 2 })
    await expect(checkRegisterRateLimit('1.1.1.1')).resolves.toBeUndefined()
  })
})

describe('logAttempt', () => {
  it('success=true 写 1，success=false 写 0', async () => {
    await logAttempt('demo_redeem:1.1.1.1', '1.1.1.1', true)
    expect(mockExecute).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO login_attempts'),
      ['demo_redeem:1.1.1.1', '1.1.1.1', 1]
    )
    await logAttempt('login:alice', '1.1.1.1', false)
    expect(mockExecute).toHaveBeenLastCalledWith(
      expect.stringContaining('INSERT INTO login_attempts'),
      ['login:alice', '1.1.1.1', 0]
    )
  })

  it('写入失败不阻塞主流程（静默吞错）', async () => {
    mockExecute.mockRejectedValue(new Error('db down'))
    await expect(logAttempt('x', '1.1.1.1', false)).resolves.toBeUndefined()
  })
})

describe('cleanupStaleAttempts', () => {
  it('执行 24h 清理且失败静默', async () => {
    await cleanupStaleAttempts()
    expect(mockExecute).toHaveBeenCalledWith(expect.stringContaining('DELETE FROM login_attempts'))
    mockExecute.mockRejectedValue(new Error('db down'))
    await expect(cleanupStaleAttempts()).resolves.toBeUndefined()
  })
})
