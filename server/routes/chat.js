const { Router } = require('express')
const pool = require('../db')
const config = require('../config')
const authMiddleware = require('../middleware/auth')
const requireFullAccount = require('../middleware/requireFullAccount')
const logger = require('../utils/logger')
const { streamChatToRes } = require('../services/deepseekProxy')
const { buildSystemPrompt } = require('../services/promptBuilder')
const { extractMemories } = require('../services/memoryExtractor')

const router = Router()

// 所有 chat 路由都需要正式账号（体验用户禁用 AI 助手）
const guarded = [authMiddleware, requireFullAccount]

const DAILY_CHAT_LIMIT = 10

// Helper: get today's usage from independent counter table
async function getTodayUsage(pool, userId) {
  const [[row]] = await pool.execute(
    'SELECT count FROM ai_usage WHERE user_id = ? AND date = CURDATE()',
    [userId]
  )
  const used = row?.count || 0
  return { used, limit: DAILY_CHAT_LIMIT, remaining: Math.max(0, DAILY_CHAT_LIMIT - used) }
}

// Helper: 原子占用一次当日额度（防并发竞态）
// 检查与计数之间的流式窗口长达数十秒，check-then-increment 会被并发绕过；
// ODKU + IF 条件把"检查+自增"压进单条语句：已满时 count 保持原值、本次不占用。
//
// 判定只认 affectedRows === 2（已存在行被实际修改）。不能写成 > 0：mysql2 默认带
// CLIENT_FOUND_ROWS（connection_config.js 默认 flags，db.js 未关），ODKU 把行"设为原值"时
// 服务端报 1 而非 MySQL 文档里的 0——> 0 会把"已满"误判为占位成功，每日上限形同虚设
// （MySQL 8.4 + mysql2 3.24 实测）。为此先 INSERT IGNORE 保证当日行存在，使第二条语句
// 不可能走"新插入"分支（新插入同样报 1）：取值只剩 2（本次加 1）与 0/1（已满未加）。
async function reserveUsage(pool, userId) {
  await pool.execute(
    'INSERT IGNORE INTO ai_usage (user_id, date, count) VALUES (?, CURDATE(), 0)',
    [userId]
  )
  const [result] = await pool.execute(
    `INSERT INTO ai_usage (user_id, date, count) VALUES (?, CURDATE(), 1)
     ON DUPLICATE KEY UPDATE count = IF(count < ?, count + 1, count)`,
    [userId, DAILY_CHAT_LIMIT]
  )
  return result.affectedRows === 2
}

// Helper: 上游失败时退还占用的额度
async function refundUsage(pool, userId) {
  await pool.execute(
    'UPDATE ai_usage SET count = GREATEST(0, count - 1) WHERE user_id = ? AND date = CURDATE()',
    [userId]
  )
}

// GET /api/chat/usage — get daily usage
router.get('/usage', guarded, async (req, res, next) => {
  try {
    const usage = await getTodayUsage(pool, req.userId)
    res.json(usage)
  } catch (err) {
    next(err)
  }
})

// POST /api/chat — SSE streaming chat
router.post('/', guarded, async (req, res, next) => {
  // 未配置上游 key：在任何落库/占位之前直接拒绝。否则 streamChatToRes 的入口 throw 会走到
  // errorHandler 的 5xx 兜底，而且此时额度已占、用户消息已入库却没有任何回复。
  // 503 + 专属 code 让前端能区分「服务未开通」与普通故障（前端 chat-engine 读 json.error 展示）
  if (!config.DEEPSEEK_API_KEY) {
    return res.status(503).json({
      error: 'AI 助手暂未开通，请稍后再试',
      code: 'AI_NOT_CONFIGURED',
    })
  }

  // Express 5 下未经 express.json 解析的请求（无 body / 非 JSON content-type）req.body 为 undefined
  const { messages, styleKey: clientStyleKey } = req.body || {}
  // userId 提到 try 外：catch 里的额度退还也要用（authMiddleware 已保证 req.userId 存在）
  const userId = req.userId
  let usageReserved = false
  let streamed = false
  try {
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: '消息不能为空' })
    }

    // 客户端消息白名单化：只接受 user/assistant 角色与字符串内容，
    // 防止恶意客户端注入 role:'system' 覆盖系统提示词；超长内容截断
    const MAX_MSG_LEN = 8000
    const safeMessages = messages
      .filter((m) => m && typeof m.content === 'string' && m.content.trim())
      .map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content.length > MAX_MSG_LEN ? m.content.slice(0, MAX_MSG_LEN) : m.content,
      }))
      // 条数上限：1MB body 可塞上百条伪历史全量发给 DeepSeek，只保留最近 20 条
      .slice(-20)
    if (safeMessages.length === 0) {
      return res.status(400).json({ error: '消息不能为空' })
    }

    // Daily limit: 先原子占位、失败再退款（见 reserveUsage 注释）
    usageReserved = await reserveUsage(pool, userId)
    if (!usageReserved) {
      const usage = await getTodayUsage(pool, userId)
      return res.status(429).json({
        error: `今日AI助手对话次数已达上限（${DAILY_CHAT_LIMIT}次），明天再来吧！`,
        code: 'DAILY_LIMIT_REACHED',
        limit: DAILY_CHAT_LIMIT,
        used: usage.used,
      })
    }

    // 1. Get user's active style + style settings in one query (merged)
    const [[userRows], [styleSettingRows], [memories], [history], [styleRows]] = await Promise.all([
      pool.execute('SELECT nickname FROM users WHERE id = ?', [userId]),
      pool.execute(
        'SELECT style_key, gender, custom_name, custom_prompt FROM user_style_settings WHERE user_id = ?',
        [userId]
      ),
      pool.execute(
        'SELECT category, content FROM conversation_memory WHERE user_id = ? ORDER BY created_at DESC LIMIT 20',
        [userId]
      ),
      pool.execute(
        'SELECT role, content FROM chat_messages WHERE user_id = ? ORDER BY created_at DESC LIMIT 10',
        [userId]
      ),
      // 白名单校验客户端 styleKey（chat_messages.style_key 为 VARCHAR(30)，非法 key 会污染数据；
      // 无效回退用户已存人设或默认 teacher，与 style.js POST 同标）
      typeof clientStyleKey === 'string' &&
      clientStyleKey.trim() &&
      clientStyleKey.trim().length <= 30
        ? pool.execute('SELECT style_key FROM style_modes WHERE style_key = ? AND is_active = 1', [
            clientStyleKey.trim(),
          ])
        : Promise.resolve([[]]),
    ])

    let styleKey =
      typeof clientStyleKey === 'string' &&
      clientStyleKey.trim() &&
      clientStyleKey.trim().length <= 30 &&
      styleRows.length > 0
        ? styleRows[0].style_key
        : null
    if (!styleKey) {
      styleKey = styleSettingRows.length > 0 ? styleSettingRows[0].style_key : 'teacher'
    }
    const userNickname = userRows.length > 0 ? userRows[0].nickname : null
    const gender = styleSettingRows.length > 0 ? styleSettingRows[0].gender : null
    const customName = styleSettingRows.length > 0 ? styleSettingRows[0].custom_name : null
    const customPrompt = styleSettingRows.length > 0 ? styleSettingRows[0].custom_prompt : null
    const recentHistory = history.reverse()

    // 5. Build system prompt
    const systemPrompt = await buildSystemPrompt(pool, {
      styleKey,
      memories,
      userNickname,
      gender,
      customName,
      customPrompt,
    })

    // 6. Save user message
    const userMsg = safeMessages[safeMessages.length - 1]
    if (userMsg.role === 'user') {
      await pool.execute(
        'INSERT INTO chat_messages (user_id, role, content, style_key) VALUES (?, ?, ?, ?)',
        [userId, 'user', userMsg.content, styleKey]
      )
    }

    // 7. Compose full API messages
    const apiMessages = [
      { role: 'system', content: systemPrompt },
      ...recentHistory.map((m) => ({ role: m.role, content: m.content })),
      ...safeMessages,
    ]

    // 8. Stream response
    const { fullText, reasoningText, failed, clientAborted } = await streamChatToRes(
      apiMessages,
      res
    )
    streamed = true

    // 额度已在入口原子占位；上游失败/流中断时退还（failed=true 不能空烧用户的每日额度）。
    // 客户端自己断开（点「停止」/离开页面）除外：上游已实际生成并计费，
    // 退款会让"看到大半后点停止"成为绕过每日上限的办法
    if (failed && !clientAborted) {
      await refundUsage(pool, userId)
    }

    // 9. Save assistant message
    if (fullText) {
      await pool.execute(
        'INSERT INTO chat_messages (user_id, role, content, reasoning_content, style_key) VALUES (?, ?, ?, ?, ?)',
        [userId, 'assistant', fullText, reasoningText || null, styleKey]
      )
    }

    // 10. Extract memories from this exchange (usually 0-2 entries, insert one by one)
    // conversation_memory 没有唯一键，INSERT IGNORE 并不去重：同一条记忆每次命中都会再插一行，
    // 把下面 LIMIT 20 的记忆窗口刷满重复项。改为"不存在才插入"
    if (userMsg.role === 'user' && fullText) {
      const newMemories = extractMemories(userMsg.content, fullText)
      for (const mem of newMemories) {
        await pool.execute(
          `INSERT INTO conversation_memory (user_id, category, content)
           SELECT ?, ?, ?
           WHERE NOT EXISTS (
             SELECT 1 FROM conversation_memory
             WHERE user_id = ? AND category = ? AND content = ?
           )`,
          [userId, mem.category, mem.content, userId, mem.category, mem.content]
        )
      }
    }
  } catch (err) {
    // 流式开始前的任何失败（读库/拼提示词/落用户消息时 DB 抖动等）同样退还占位：
    // 上限是真实生效的，不能让服务端故障空烧用户当日额度。流中错误由 streamChatToRes
    // 内部吞掉并以 failed 返回（上方已退），流后的落库失败不退——用户已拿到完整回复
    if (usageReserved && !streamed) {
      await refundUsage(pool, userId).catch((refundErr) =>
        logger.error({ err: refundErr.message }, '[Chat] refund usage failed')
      )
    }
    if (!res.headersSent) {
      next(err)
    } else {
      logger.error({ err: err.message }, '[Chat Error after headers sent]')
    }
  }
})

// GET /api/chat/history — get recent messages
router.get('/history', guarded, async (req, res, next) => {
  try {
    // 夹取到 [1, 100]：parseInt 对负数/0/NaN 的结果直接进 SQL 会触发语法错误（500）
    const limit = Math.max(1, Math.min(parseInt(req.query.limit, 10) || 50, 100))
    // 用 pool.query 而非 execute：MySQL 8 预编译语句不支持 LIMIT ? 占位符（ER_WRONG_ARGUMENTS）
    const [rows] = await pool.query(
      'SELECT role, content, reasoning_content, style_key, created_at FROM chat_messages WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
      [req.userId, limit]
    )
    res.json({ messages: rows.reverse() })
  } catch (err) {
    next(err)
  }
})

// POST /api/chat/clear-memory — clear all conversation memory and chat history
router.post('/clear-memory', guarded, async (req, res, next) => {
  try {
    await pool.execute('DELETE FROM conversation_memory WHERE user_id = ?', [req.userId])
    await pool.execute('DELETE FROM chat_messages WHERE user_id = ?', [req.userId])
    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})

module.exports = router
