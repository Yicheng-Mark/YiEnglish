import { useState, useEffect, useCallback, useRef } from 'react'
import { getAudioContext } from '../utils/audioContext.js'
import { addToErrorBook } from '../utils/errorBook.js'
import { normalizeWordName } from '../utils/wordName.js'
import { playMediaSafe } from '../utils/playMediaSafe.js'

// ========== 音频合成（机械键盘模拟）==========

// 预生成白噪声 buffer，避免每次按键都重新分配内存
function createNoiseBuffer(ctx) {
  if (!ctx) return null
  const bufferSize = ctx.sampleRate * 0.008 // 8ms
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

function playKeySound(noiseBufferRef) {
  const audioCtx = getAudioContext()
  if (!audioCtx) return
  // audioContext.js 重建 ctx（close→new）后，缓存的 buffer 仍属于已关闭的 ctx，
  // Safari 上播放会抛错（被 catch 吞掉）导致之后按键一直静音：ctx 不一致时重建 buffer
  if (!noiseBufferRef.current || noiseBufferRef.current.ctx !== audioCtx) {
    noiseBufferRef.current = { ctx: audioCtx, buffer: createNoiseBuffer(audioCtx) }
  }
  const noiseBuffer = noiseBufferRef.current.buffer
  if (!noiseBuffer) return
  try {
    const ctx = audioCtx
    const now = ctx.currentTime

    // 1. 白噪声 burst（复用预生成的 buffer）
    const noise = ctx.createBufferSource()
    noise.buffer = noiseBuffer

    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = 4000

    const noiseGain = ctx.createGain()
    noiseGain.gain.setValueAtTime(0.4, now)
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.008)

    noise.connect(filter)
    filter.connect(noiseGain)
    noiseGain.connect(ctx.destination)
    noise.start(now)
    noise.stop(now + 0.008)

    // 2. 短促高频 tone
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.value = 1000
    const toneGain = ctx.createGain()
    toneGain.gain.setValueAtTime(0.2, now)
    toneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04)
    osc.connect(toneGain)
    toneGain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.04)
  } catch {}
}

function playSound(type) {
  const audioCtx = getAudioContext()
  if (!audioCtx) return
  try {
    const ctx = audioCtx
    const now = ctx.currentTime

    if (type === 'correct') {
      const osc1 = ctx.createOscillator()
      osc1.type = 'sine'
      osc1.frequency.value = 1200
      const g1 = ctx.createGain()
      g1.gain.setValueAtTime(0.3, now)
      g1.gain.exponentialRampToValueAtTime(0.001, now + 0.12)
      osc1.connect(g1)
      g1.connect(ctx.destination)
      osc1.start(now)
      osc1.stop(now + 0.12)

      const osc2 = ctx.createOscillator()
      osc2.type = 'sine'
      osc2.frequency.value = 1500
      const g2 = ctx.createGain()
      g2.gain.setValueAtTime(0.2, now)
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.12)
      osc2.connect(g2)
      g2.connect(ctx.destination)
      osc2.start(now)
      osc2.stop(now + 0.12)
    } else if (type === 'wrong') {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.value = 180
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.2, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now)
      osc.stop(now + 0.18)
    } else if (type === 'finish') {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.3, now)
      osc.frequency.setValueAtTime(800, now)
      osc.frequency.setValueAtTime(1200, now + 0.12)
      osc.frequency.setValueAtTime(1600, now + 0.25)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now)
      osc.stop(now + 0.4)
    }
  } catch {}
}

export default function useTyping(
  words,
  soundEnabled,
  wordRepeatCount = 1,
  isErrorBookMode = false,
  dictName = '',
  autoRemoveErrorWord = true,
  onWordComplete = null,
  onAutoRemove = null,
  onError = null,
  resetKey = null
) {
  const [wordIndex, setWordIndex] = useState(0)
  const [currentInput, setCurrentInput] = useState('')
  const [isWrong, setIsWrong] = useState(false)
  const [isFinished, setIsFinished] = useState(false)
  const [startTime, setStartTime] = useState(null)
  // 同事件闭包内完成整章时 state 尚未更新（读到的还是 null，elapsed 会算成
  // Unix 纪元秒数），ref 同步真实开始时间供完成统计读取
  const startTimeRef = useRef(null)
  const [stats, setStats] = useState({
    time: 0,
    inputCount: 0,
    correctCount: 0,
    wpm: 0,
    accuracy: 0,
  })
  const timerRef = useRef(null)
  const inputCountRef = useRef(0)
  const correctCountRef = useRef(0)
  const repeatCountRef = useRef(0)
  const currentInputRef = useRef('')
  const hasWrongInCurrentWordRef = useRef(false)
  const lastWordHadErrorRef = useRef(false)
  const wordIndexRef = useRef(0)
  const wordsRef = useRef(words)
  wordsRef.current = words
  const prevWordsRef = useRef(words)
  // A1：resetKey 变化（Typing 传 `${dictId}:${chapterId}:${reloadKey}`）代表换章/重载，
  // 必须走完整重置；不传（undefined 常量）时比较恒为 false，行为退化为纯长度判断，
  // 与历史行为完全一致
  const prevResetKeyRef = useRef(resetKey)
  // resetKey 变化后的下一次 words 替换（切章后的 setWords 到达）不再做长度比较，
  // 否则「旧章词多 → 新章词少」仍会被误判成删词
  const skipNextLengthCheckRef = useRef(false)
  // A2：首词自动朗读的「已播」标记——每次完整重置或 soundEnabled 关→开时清除
  const hasSpokenFirstWordRef = useRef(false)
  const prevSoundEnabledRef = useRef(soundEnabled)
  wordIndexRef.current = wordIndex
  const onWordCompleteRef = useRef(onWordComplete)
  onWordCompleteRef.current = onWordComplete
  const onAutoRemoveRef = useRef(onAutoRemove)
  onAutoRemoveRef.current = onAutoRemove
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError

  // 白噪声 buffer，首次播放时懒创建
  const noiseBufferRef = useRef(null)

  // 错字后 300ms 自动清空输入的定时器句柄：
  // 跳词/切章/退格/重打时必须先取消，否则到点会把新上下文里已敲的输入清掉
  const wrongResetTimerRef = useRef(null)
  const clearWrongResetTimer = useCallback(() => {
    if (wrongResetTimerRef.current) {
      clearTimeout(wrongResetTimerRef.current)
      wrongResetTimerRef.current = null
    }
  }, [])

  const audioCacheRef = useRef(new Map())

  // 发音缓存上限：一章 25 词 + 预载余量，跨章连打时足够大又不会无限增长
  const AUDIO_CACHE_MAX = 100

  const getOrCreateAudio = useCallback((word) => {
    const cache = audioCacheRef.current
    let audio = cache.get(word)
    if (!audio) {
      // 跨章连打时缓存只增不减（React Router 下跳章是同组件 param 变化，
      // 不触发 unmount 清理），超限按插入序逐出最旧条目（FIFO；命中不重排，
      // 一章 25 词 + 预载余量下「正在播的必是较新条目」，不会被逐出），
      // 防止连打多章累积数百个已预载音频的 Audio 元素
      if (cache.size >= AUDIO_CACHE_MAX) {
        const oldestKey = cache.keys().next().value
        if (oldestKey !== undefined) {
          const oldest = cache.get(oldestKey)
          cache.delete(oldestKey)
          try {
            oldest.pause()
            oldest.src = ''
          } catch {}
        }
      }
      audio = new Audio(
        `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(word)}&type=2`
      )
      audio.preload = 'auto'
      cache.set(word, audio)
    }
    return audio
  }, [])

  const preloadWord = useCallback(
    (word) => {
      if (!soundEnabled || !word) return
      const audio = getOrCreateAudio(word)
      if (audio.readyState === 0) {
        try {
          audio.load()
        } catch {}
      }
    },
    [soundEnabled, getOrCreateAudio]
  )

  const speakWord = useCallback(
    (word) => {
      if (!soundEnabled || !word) return
      const audio = getOrCreateAudio(word)
      try {
        audio.currentTime = 0
      } catch {}
      playMediaSafe(audio)
    },
    [soundEnabled, getOrCreateAudio]
  )

  // words / resetKey 变化时处理状态：区分「换章/重载（完整重置）」和「同词表删词」
  useEffect(() => {
    const keyChanged = resetKey !== prevResetKeyRef.current
    prevResetKeyRef.current = resetKey
    if (keyChanged) {
      skipNextLengthCheckRef.current = true
    }

    const prev = prevWordsRef.current
    const prevLen = prev.length
    const newLen = words.length
    const isWordRemoval =
      !keyChanged && !skipNextLengthCheckRef.current && newLen < prevLen && prevLen > 0
    skipNextLengthCheckRef.current = false

    if (isWordRemoval) {
      // 单词被移除：智能调整 wordIndex，保留统计数据
      const removedIdx = prev.findIndex((w, i) => !words[i] || w.name !== words[i].name)
      if (removedIdx !== -1) {
        if (removedIdx < wordIndexRef.current) {
          // 被移除的词在当前词之前，index 需要前移
          setWordIndex((prev) => Math.max(0, prev - 1))
        } else if (removedIdx === wordIndexRef.current) {
          // 当前词被移除，保持 index（此时该位置已是下一个词）
          setWordIndex(Math.min(wordIndexRef.current, Math.max(0, newLen - 1)))
        }
        // removedIdx > wordIndex: 无需调整
      }
      // 清空输入状态，但保留统计
      setCurrentInput('')
      currentInputRef.current = ''
      setIsWrong(false)
      repeatCountRef.current = 0
      hasWrongInCurrentWordRef.current = false

      if (newLen === 0) {
        setIsFinished(true)
      }
    } else {
      // 新词库加载：完整重置
      setWordIndex(0)
      setCurrentInput('')
      currentInputRef.current = ''
      setIsWrong(false)
      setIsFinished(false)
      setStartTime(null)
      startTimeRef.current = null
      setStats({ time: 0, inputCount: 0, correctCount: 0, wpm: 0, accuracy: 0 })
      inputCountRef.current = 0
      correctCountRef.current = 0
      repeatCountRef.current = 0
      hasWrongInCurrentWordRef.current = false
      // A2：重置后允许重新自动朗读首词（本 effect 先于下方朗读 effect 执行）
      hasSpokenFirstWordRef.current = false
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }

    prevWordsRef.current = words

    return () => {
      if (wrongResetTimerRef.current) {
        clearTimeout(wrongResetTimerRef.current)
        wrongResetTimerRef.current = null
      }
    }
  }, [words, resetKey])

  // 音频缓存只在组件卸载时统一清理。不能挂在 [words] 上：删词/重载词表都会触发，
  // 会把正在播放的发音掐断并丢弃全部预加载缓存
  useEffect(() => {
    // cleanup 时 ref.current 可能已指向新的 Map（严格模式双挂载等场景），
    // 用挂载时的快照清理，避免清掉后来重建的缓存
    const cache = audioCacheRef.current
    return () => {
      cache.forEach((audio) => {
        try {
          audio.pause()
          audio.currentTime = 0
        } catch {}
      })
      cache.clear()
    }
  }, [])

  // soundEnabled 为 true 时朗读首词（标记型：每次完整重置/开声音只播一次）。
  // 不把 currentInput 放进触发条件——首词打错被 300ms 自动清空后曾导致发音重播（A2）
  useEffect(() => {
    // soundEnabled 关→开：允许重新播报首词
    if (soundEnabled && !prevSoundEnabledRef.current) {
      hasSpokenFirstWordRef.current = false
    }
    prevSoundEnabledRef.current = soundEnabled
    if (!soundEnabled || hasSpokenFirstWordRef.current || words.length === 0 || wordIndex !== 0) {
      return
    }
    hasSpokenFirstWordRef.current = true
    speakWord(words[0]?.name)
    preloadWord(words[1]?.name)
  }, [soundEnabled, words, wordIndex, speakWord, preloadWord])

  // 计时器
  useEffect(() => {
    if (startTime && !isFinished) {
      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000)
        setStats((prev) => {
          // StatsPanel 常驻打字页：inputCount/correctCount/accuracy 若只在整章
          // 完成时一次性写入，中途面板会一直显示 0 输入 / 0 正确 / 0%——
          // 这里随每秒计时一并从 ref 同步（完成时 handleInput 仍写权威终值）
          const inputCount = inputCountRef.current
          const correctCount = correctCountRef.current
          if (
            prev.time === elapsed &&
            prev.inputCount === inputCount &&
            prev.correctCount === correctCount
          ) {
            return prev
          }
          return {
            ...prev,
            time: elapsed,
            inputCount,
            correctCount,
            wpm: elapsed > 0 ? Math.round((correctCount / elapsed) * 60) : 0,
            accuracy: inputCount > 0 ? Math.round((correctCount / inputCount) * 100) / 100 : 0,
          }
        })
      }, 1000)
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [startTime, isFinished])

  const safeIndex = words.length > 0 ? Math.min(wordIndex, words.length - 1) : 0
  const currentWord = words[safeIndex] || null

  const handleInput = useCallback(
    (key) => {
      if (isFinished || !currentWord) return
      // 任何新输入（含退格）都使先前错字触发的 300ms 自动清空作废，
      // 连错时也避免定时器堆叠
      clearWrongResetTimer()
      if (!startTime) {
        const now = Date.now()
        setStartTime(now)
        startTimeRef.current = now
      }
      if (key === 'Backspace') {
        setCurrentInput((prev) => {
          const next = prev.slice(0, -1)
          currentInputRef.current = next
          return next
        })
        setIsWrong(false)
        return
      }

      if (soundEnabled) playKeySound(noiseBufferRef)

      const target = normalizeWordName(currentWord.name)
      const nextInput = currentInputRef.current + key
      inputCountRef.current += 1

      if (target.startsWith(nextInput)) {
        currentInputRef.current = nextInput
        setCurrentInput(nextInput)
        setIsWrong(false)
        if (nextInput === target) {
          if (soundEnabled) playSound('correct')
          correctCountRef.current += target.length
          const completedTimes = repeatCountRef.current + 1
          const shouldAdvance = wordRepeatCount !== 0 && completedTimes >= wordRepeatCount
          if (shouldAdvance) {
            // 重复模式下必须整轮都完成且从未出错，才能从功能词本自动移除。
            // 若在第一次拼对时就删除，后续重复即使打错也无法把词恢复回来。
            if (autoRemoveErrorWord && !hasWrongInCurrentWordRef.current) {
              onAutoRemoveRef.current?.(currentWord.name)
            }
            lastWordHadErrorRef.current = hasWrongInCurrentWordRef.current
            onWordCompleteRef.current?.(currentWord.name)
            if (wordIndex >= words.length - 1) {
              if (soundEnabled) playSound('finish')
              setIsFinished(true)
              // 用 ref 而非闭包里的 state：跳词直达章尾时本闭包里的 startTime
              // 还是 null（首键 setStartTime 尚未重渲染），elapsed 会算成 Unix 纪元秒数
              const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000) || 1
              setStats({
                time: elapsed,
                inputCount: inputCountRef.current,
                correctCount: correctCountRef.current,
                wpm: Math.round((correctCountRef.current / elapsed) * 60),
                accuracy:
                  inputCountRef.current > 0
                    ? Math.round((correctCountRef.current / inputCountRef.current) * 100) / 100
                    : 0,
              })
            } else {
              setWordIndex((prev) => prev + 1)
              currentInputRef.current = ''
              setCurrentInput('')
              repeatCountRef.current = 0
              hasWrongInCurrentWordRef.current = false
              speakWord(wordsRef.current[wordIndex + 1]?.name)
              preloadWord(wordsRef.current[wordIndex + 2]?.name)
            }
          } else {
            repeatCountRef.current = completedTimes
            currentInputRef.current = ''
            setCurrentInput('')
            speakWord(currentWord?.name)
          }
        }
      } else {
        if (soundEnabled) playSound('wrong')
        currentInputRef.current = nextInput
        setCurrentInput(nextInput)
        setIsWrong(true)
        hasWrongInCurrentWordRef.current = true

        if (onErrorRef.current) {
          const letterIndex = currentInputRef.current.length - 1
          onErrorRef.current(currentWord, target[letterIndex], key, letterIndex)
        }

        if (!isErrorBookMode && currentWord) {
          addToErrorBook({
            word: currentWord.name,
            trans: Array.isArray(currentWord.trans)
              ? currentWord.trans.join('; ')
              : currentWord.trans,
            notation: currentWord.notation,
            dictName,
          })
        }

        clearWrongResetTimer()
        wrongResetTimerRef.current = setTimeout(() => {
          wrongResetTimerRef.current = null
          currentInputRef.current = ''
          setCurrentInput('')
          setIsWrong(false)
        }, 300)
      }
    },
    [
      currentWord,
      wordIndex,
      words,
      isFinished,
      startTime,
      speakWord,
      preloadWord,
      soundEnabled,
      wordRepeatCount,
      isErrorBookMode,
      dictName,
      autoRemoveErrorWord,
      // onAutoRemove 不进依赖：回调内经 onAutoRemoveRef 调用（每渲染同步最新值），
      // 避免父组件回调身份变化导致整个输入回调重建
      clearWrongResetTimer,
    ]
  )

  const jumpTo = useCallback(
    (index) => {
      if (index < 0 || index >= wordsRef.current.length) return
      clearWrongResetTimer()
      setWordIndex(index)
      currentInputRef.current = ''
      setCurrentInput('')
      setIsWrong(false)
      setIsFinished(false)
      repeatCountRef.current = 0
      hasWrongInCurrentWordRef.current = false
      if (soundEnabled) {
        speakWord(wordsRef.current[index]?.name)
        preloadWord(wordsRef.current[index + 1]?.name)
        // 已手动朗读当前词：占用首词自动朗读标记，避免 wordIndex 变回 0 时 effect 重播
        hasSpokenFirstWordRef.current = true
      }
    },
    [soundEnabled, speakWord, preloadWord, clearWrongResetTimer]
  )

  const reset = useCallback(() => {
    clearWrongResetTimer()
    setWordIndex(0)
    currentInputRef.current = ''
    setCurrentInput('')
    setIsWrong(false)
    setIsFinished(false)
    setStartTime(null)
    startTimeRef.current = null
    setStats({ time: 0, inputCount: 0, correctCount: 0, wpm: 0, accuracy: 0 })
    inputCountRef.current = 0
    correctCountRef.current = 0
    repeatCountRef.current = 0
    hasWrongInCurrentWordRef.current = false
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (soundEnabled && wordsRef.current.length > 0) {
      speakWord(wordsRef.current[0]?.name)
      preloadWord(wordsRef.current[1]?.name)
      // 已手动朗读首词：占用标记，避免 wordIndex 变回 0 时 effect 重播
      hasSpokenFirstWordRef.current = true
    }
  }, [soundEnabled, speakWord, preloadWord, clearWrongResetTimer])

  return {
    currentWord,
    currentInput,
    wordIndex,
    stats,
    isFinished,
    isWrong,
    handleInput,
    jumpTo,
    reset,
    startTime,
    lastWordHadErrorRef,
  }
}
