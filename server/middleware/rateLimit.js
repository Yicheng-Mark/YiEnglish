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
    `SELECT COUNT(*) AS cnt FROM login_attempts
     WHERE ip_address = ? AND success = 0 AND created_at > NOW() - INTERVAL 15 MINUTE`,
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
