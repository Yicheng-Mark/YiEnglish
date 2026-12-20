import { memo } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import styles from './AICircleFloat.module.css'

// Safari 16.4 之前不支持正则后行断言，而 remark-gfm 的自动链接扩展每次解析 Markdown 都会构造
// 带后行断言的正则。esbuild 无法降级这个语法，只能把字面量改写成运行时的 new RegExp(...)，
// 于是在这些浏览器上第一条助手消息一渲染就抛 SyntaxError；渲染期抛错没有下层错误边界兜底，
// 会把整个应用打崩（Safari 14–15.3 正是 legacy 构建要保住的范围）。
// 不支持时降级为不带 GFM：表格 / 删除线 / 任务列表 / 自动链接按纯文本渲染，其余照常。
const supportsRegexLookbehind = (() => {
  try {
    new RegExp('(?<=a)b')
    return true
  } catch {
    return false
  }
})()
const remarkPlugins = supportsRegexLookbehind ? [remarkGfm] : []

// 单条消息气泡：流式期间只有最后一条消息对象会被替换（见各处的 flush 实现），
// 历史消息引用保持稳定从而被 memo 跳过，避免 ReactMarkdown 每帧重新解析全部历史
const MessageBubble = memo(function MessageBubble({ msg }) {
  return (
    <div className={`${styles.message} ${styles[msg.role]}`}>
      <div className={styles.bubble}>
        {msg.reasoningContent && (
          <details className={styles.thinkingBlock}>
            <summary>💭 思考过程</summary>
            <div className={styles.thinkingContent}>{msg.reasoningContent}</div>
          </details>
        )}
        {msg.role === 'assistant' ? (
          <div className={styles.markdown}>
            <ReactMarkdown remarkPlugins={remarkPlugins}>{msg.content}</ReactMarkdown>
          </div>
        ) : (
          <div>{msg.content}</div>
        )}
      </div>
    </div>
  )
})

export default MessageBubble
