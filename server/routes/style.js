const { Router } = require('express')
const pool = require('../db')
const authMiddleware = require('../middleware/auth')
const requireFullAccount = require('../middleware/requireFullAccount')

const router = Router()

// 所有 style 路由都需要正式账号（体验用户禁用 AI 助手）
const guarded = [authMiddleware, requireFullAccount]

// GET /api/style — get current style + all available styles
router.get('/', guarded, async (req, res, next) => {
  try {
    // Get all active styles
    const [allStyles] = await pool.execute(
      'SELECT style_key, name, avatar, description FROM style_modes WHERE is_active = 1 ORDER BY sort_order'
    )

    // Get user's current style + custom_name + gender + custom_prompt
    const [userStyle] = await pool.execute(
      'SELECT style_key, custom_name, gender, custom_prompt FROM user_style_settings WHERE user_id = ?',
      [req.userId]
    )
    const currentKey = userStyle.length > 0 ? userStyle[0].style_key : 'teacher'
    const current = allStyles.find((s) => s.style_key === currentKey) || allStyles[0]

    // Override name with custom_name if set
    if (current && userStyle.length > 0) {
      if (userStyle[0].custom_name) current.custom_name = userStyle[0].custom_name
      if (userStyle[0].gender) current.gender = userStyle[0].gender
      if (userStyle[0].custom_prompt) current.custom_prompt = userStyle[0].custom_prompt
    }

    res.json({ current, all: allStyles })
  } catch (err) {
    next(err)
  }
})

// POST /api/style — switch active style
router.post('/', guarded, async (req, res, next) => {
  try {
    // Express 5 下未经 express.json 解析的请求 req.body 为 undefined，不能直接解构
    const { styleKey: rawStyleKey, customName, gender } = req.body || {}
    // style_key 列 VARCHAR(30)：truthy 的对象/数字/超长串若直接进查询参数会触发驱动层 500，
    // 先做类型与长度校验（与 favorites.js dictId 同款收敛）
    const styleKey = typeof rawStyleKey === 'string' ? rawStyleKey.trim() : ''
    if (!styleKey) {
      return res.status(400).json({ error: 'styleKey 不能为空' })
    }
    if (styleKey.length > 30) {
      return res.status(400).json({ error: '无效的风格' })
    }

    // 可选字段套用与 PATCH /name、PATCH /gender 完全相同的标准，
    // POST 不能成为绕过长度限制与白名单的旁路
    let nameValue = null
    if (customName != null) {
      if (typeof customName !== 'string' || customName.trim().length === 0) {
        return res.status(400).json({ error: '名称不能为空' })
      }
      if (customName.trim().length > 12) {
        return res.status(400).json({ error: '名称不能超过12个字符' })
      }
      nameValue = customName.trim()
    }
    let genderValue = null
    if (gender != null) {
      if (!['male', 'female'].includes(gender)) {
        return res.status(400).json({ error: '性别值无效' })
      }
      genderValue = gender
    }

    // Validate style exists
    const [styleRows] = await pool.execute(
      'SELECT style_key, name, avatar FROM style_modes WHERE style_key = ? AND is_active = 1',
      [styleKey]
    )
    if (styleRows.length === 0) {
      return res.status(400).json({ error: '无效的风格' })
    }

    // Upsert user style (keep existing custom_name/gender unless new ones provided)
    await pool.execute(
      `INSERT INTO user_style_settings (user_id, style_key, custom_name, gender) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE style_key = VALUES(style_key), custom_name = COALESCE(VALUES(custom_name), custom_name), gender = COALESCE(VALUES(gender), gender)`,
      [req.userId, styleKey, nameValue, genderValue]
    )

    res.json({
      styleKey: styleRows[0].style_key,
      name: styleRows[0].name,
      avatar: styleRows[0].avatar,
    })
  } catch (err) {
    next(err)
  }
})

// PATCH /api/style/name — update custom name only
router.patch('/name', guarded, async (req, res, next) => {
  try {
    const { customName } = req.body || {}
    if (typeof customName !== 'string' || customName.trim().length === 0) {
      return res.status(400).json({ error: '名称不能为空' })
    }
    if (customName.trim().length > 12) {
      return res.status(400).json({ error: '名称不能超过12个字符' })
    }

    const [userStyle] = await pool.execute(
      'SELECT style_key FROM user_style_settings WHERE user_id = ?',
      [req.userId]
    )
    if (userStyle.length === 0) {
      return res.status(400).json({ error: '请先选择一个 AI 伙伴' })
    }

    await pool.execute('UPDATE user_style_settings SET custom_name = ? WHERE user_id = ?', [
      customName.trim(),
      req.userId,
    ])

    res.json({ customName: customName.trim() })
  } catch (err) {
    next(err)
  }
})

// PATCH /api/style/gender — update gender only
router.patch('/gender', guarded, async (req, res, next) => {
  try {
    const validGenders = ['male', 'female']
    const { gender } = req.body || {}
    if (!gender || !validGenders.includes(gender)) {
      return res.status(400).json({ error: '性别值无效' })
    }

    await pool.execute(
      `INSERT INTO user_style_settings (user_id, style_key, gender) VALUES (?, 'teacher', ?)
       ON DUPLICATE KEY UPDATE gender = VALUES(gender)`,
      [req.userId, gender]
    )

    res.json({ gender })
  } catch (err) {
    next(err)
  }
})

// PATCH /api/style/custom-prompt — update custom personality prompt
router.patch('/custom-prompt', guarded, async (req, res, next) => {
  try {
    const { customPrompt } = req.body || {}
    if (typeof customPrompt !== 'string') {
      return res.status(400).json({ error: 'customPrompt 必须是字符串' })
    }
    const trimmed = customPrompt.trim()
    if (trimmed.length > 500) {
      return res.status(400).json({ error: '自定义描述不能超过500个字符' })
    }

    const [userStyle] = await pool.execute(
      'SELECT style_key FROM user_style_settings WHERE user_id = ?',
      [req.userId]
    )
    if (userStyle.length === 0) {
      return res.status(400).json({ error: '请先选择一个 AI 伙伴' })
    }

    const value = trimmed.length > 0 ? trimmed : null
    await pool.execute('UPDATE user_style_settings SET custom_prompt = ? WHERE user_id = ?', [
      value,
      req.userId,
    ])

    res.json({ customPrompt: value })
  } catch (err) {
    next(err)
  }
})

// POST /api/style/reset-personality — reset custom prompt (custom style only)
router.post('/reset-personality', guarded, async (req, res, next) => {
  try {
    const [userStyle] = await pool.execute(
      'SELECT style_key FROM user_style_settings WHERE user_id = ?',
      [req.userId]
    )
    if (userStyle.length === 0 || userStyle[0].style_key !== 'custom') {
      return res.status(400).json({ error: '只有自定义性格可以重置' })
    }
    await pool.execute('UPDATE user_style_settings SET custom_prompt = NULL WHERE user_id = ?', [
      req.userId,
    ])
    res.json({ success: true, styleKey: 'custom' })
  } catch (err) {
    next(err)
  }
})

// POST /api/style/reset — reset to default settings
router.post('/reset', guarded, async (req, res, next) => {
  try {
    await pool.execute(
      `INSERT INTO user_style_settings (user_id, style_key, custom_name, gender, custom_prompt)
       VALUES (?, 'teacher', NULL, NULL, NULL)
       ON DUPLICATE KEY UPDATE style_key = 'teacher', custom_name = NULL, gender = NULL, custom_prompt = NULL`,
      [req.userId]
    )
    res.json({ styleKey: 'teacher', customName: null, gender: null, customPrompt: null })
  } catch (err) {
    next(err)
  }
})

module.exports = router
