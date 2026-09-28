// @vitest-environment jsdom
// useCorpusSettings：设置读改存——默认值（挂载即持久化）、存量与默认值合并、
// 损坏数据兜底、updateSetting/toggleSetting 的更新与落盘。
import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useCorpusSettings } from './useCorpusSettings.js'

const KEY = 'lingoforge_corpus_settings'

const DEFAULTS = {
  subtitleSize: 16,
  videoLoop: false,
  hideVideo: false,
  showPhonetic: true,
  showNotes: true,
  dictationFollowMode: 'dictation',
  posHighlight: true,
}

beforeEach(() => {
  localStorage.clear()
})

describe('useCorpusSettings', () => {
  it('无存储 → 全默认值，且挂载即写入 localStorage', () => {
    const { result } = renderHook(() => useCorpusSettings())
    expect(result.current.settings).toEqual(DEFAULTS)
    expect(JSON.parse(localStorage.getItem(KEY))).toEqual(DEFAULTS)
  })

  it('存量设置 → 与默认值合并，只覆盖出现的字段', () => {
    localStorage.setItem(KEY, JSON.stringify({ subtitleSize: 20, hideVideo: true }))
    const { result } = renderHook(() => useCorpusSettings())
    expect(result.current.settings).toEqual({ ...DEFAULTS, subtitleSize: 20, hideVideo: true })
  })

  it('损坏 JSON → 回退默认值不抛错', () => {
    localStorage.setItem(KEY, '{broken json')
    const { result } = renderHook(() => useCorpusSettings())
    expect(result.current.settings).toEqual(DEFAULTS)
  })

  it('updateSetting → 更新单个字段并持久化，其余字段不动', () => {
    const { result } = renderHook(() => useCorpusSettings())
    act(() => result.current.updateSetting('subtitleSize', 18))
    expect(result.current.settings.subtitleSize).toBe(18)
    expect(result.current.settings.videoLoop).toBe(false)
    const saved = JSON.parse(localStorage.getItem(KEY))
    expect(saved.subtitleSize).toBe(18)
    expect(saved.showPhonetic).toBe(true)
  })

  it('toggleSetting → 布尔翻转并持久化', () => {
    localStorage.setItem(KEY, JSON.stringify({ videoLoop: false }))
    const { result } = renderHook(() => useCorpusSettings())
    act(() => result.current.toggleSetting('videoLoop'))
    expect(result.current.settings.videoLoop).toBe(true)
    expect(JSON.parse(localStorage.getItem(KEY)).videoLoop).toBe(true)
  })
})
