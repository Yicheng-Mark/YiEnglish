// 迁移 SQL 逐句切分（纯函数，抽自 index.js runMigrations）。
// 朴素 split(';') 会误切 CHECK 约束、INSERT 字面量、PREPARE 内嵌 SQL 等引号内的分号。
// 逐字符扫描：
//  - 跟踪是否在 '...' 字符串内（'' 视为转义引号而非结束；\' 前导奇数反斜杠同样视为转义）
//  - 引号外的 -- 到行尾为注释，扫描器直接跳过（注释里的引号/分号不再干扰状态机）
//  仅在引号外的 ';' 处断句；随后过滤 USE 语句与空语句，保持语句顺序。
function splitSqlStatements(sql) {
  const statements = []
  let buf = ''
  let inStr = false
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i]
    // 引号外 -- 注释：整段跳到行尾（含内部的引号与分号，均不参与扫描）
    if (!inStr && ch === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') i++
      continue
    }
    buf += ch
    if (ch === "'") {
      // 连续两个单引号 = 转义字面引号（''），不算字符串结束
      if (inStr && sql[i + 1] === "'") {
        buf += sql[i + 1]
        i++
        continue
      }
      // \' 转义：字符串内遇 ' 先数前导连续反斜杠，奇数个则该引号被转义，不闭串
      //（偶数个 = 转义的反斜杠本身，引号正常闭串）
      if (inStr) {
        let backslashes = 0
        for (let j = i - 1; j >= 0 && sql[j] === '\\'; j--) backslashes++
        if (backslashes % 2 === 1) continue
      }
      inStr = !inStr
    } else if (ch === ';' && !inStr) {
      // 引号外分号 = 语句边界；把缓冲里的整段（含分号）交给清洗
      statements.push(buf)
      buf = ''
    }
  }
  if (buf.trim()) statements.push(buf)
  return statements
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('USE '))
    .map((s) => (s.endsWith(';') ? s.slice(0, -1).trim() : s))
    .filter(Boolean)
}

module.exports = splitSqlStatements
