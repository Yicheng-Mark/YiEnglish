const pool = require('../db')
const config = require('../config')

async function checkLoginRateLimit(username, ip) {
  // 用户名维度按 (identifier, ip) 对计数：若只按用户名计数，攻击者无需密码即可
  // 连发失败请求把任意用户锁在登录之外（针对性 DoS）。按对计数后，攻击者只烧光
  // 自己 IP 的名额，受害者从他处登录不受影响；单源爆破仍受本维度 + 下方 IP 维度双拦。
  const [rows] = await pool.execute(
    `SELECT COUNT(*) AS cnt FROM login_attempts
     WHERE identifier = ? AND ip_address = ? AND success = 0 AND created_at > NOW() - INTERVAL 15 MINUTE`,
    [username, ip]
  )
  if (rows[0].cnt >= config.LOGIN_RATE_LIMIT_MAX) {
    const err = new Error('登录尝试过于频繁，请稍后再试')
    err.status = 429
    throw err
  }

  const [ipRows] = await pool.execute(
    // IP 维度只计登录路径的失败：register:/recover:/demo_redeem: 前缀的功能行
    // 不算进来。修复前 demo 兑换的每日/终身/已体验拒绝会在此累计——NAT 出口
    // 20 条/15min 即让全出口登不上 login/register/recover（正常用户重试即可触发）。
    // 伪造含前缀的用户名登录不构成绕过：合法用户名不含 ':'（validateUsername），
    // 带前缀的登录尝试永远打不中真实账号，真实账号的爆破仍全量计数
    `SELECT COUNT(*) AS cnt FROM login_attempts
     WHERE ip_address = ? AND success = 0 AND created_at > NOW() - INTERVAL 15 MINUTE
       AND identifier NOT LIKE 'demo_redeem:%'
       AND identifier NOT LIKE 'register:%'
       AND identifier NOT LIKE 'recover:%'`,
    [ip]
  )
  if (ipRows[0].cnt >= config.LOGIN_RATE_LIMIT_MAX * 4) {
    const err = new Error('登录尝试过于频繁，请稍后再试')
    err.status = 429
    throw err
  }
}

async function checkRegisterRateLimit(ip) {
  const key = `register:${ip}`
  const [rows] = await pool.execute(
    `SELECT COUNT(*) AS cnt FROM login_attempts
     WHERE identifier = ? AND created_at > NOW() - INTERVAL 1 HOUR`,
    [key]
  )
  if (rows[0].cnt >= config.REGISTER_RATE_LIMIT_MAX) {
    const err = new Error('注册尝试过于频繁，请稍后再试')
    err.status = 429
    throw err
  }
}

async function logAttempt(identifier, ip, success) {
  try {
    await pool.execute(
      'INSERT INTO login_attempts (identifier, ip_address, success) VALUES (?, ?, ?)',
      [identifier, ip, success ? 1 : 0]
    )
  } catch {
    // log failures should not block the main flow
  }
}

async function cleanupStaleAttempts() {
  try {
    await pool.execute('DELETE FROM login_attempts WHERE created_at < NOW() - INTERVAL 24 HOUR')
  } catch {
    // ignore
  }
}

module.exports = { checkLoginRateLimit, checkRegisterRateLimit, logAttempt, cleanupStaleAttempts }
