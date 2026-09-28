// @vitest-environment jsdom
// useWordExtractor：字幕词提取——只收「词典可命中」的词、停用词/短词过滤、
// 大小写归并去重、词形还原（复数/过去式映射到原形词条）、
// 按词典优先级 + 首现顺序排序。
import { describe, it, expect } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useWordExtractor } from './useWordExtractor.js'

function makeWordMap(keys) {
  return new Map(keys.map((k) => [k, { name: k, trans: [`[n] ${k}`] }]))
}

function extract(props) {
  const { result } = renderHook(() => useWordExtractor(props))
  return result.current
}

describe('useWordExtractor', () => {
  it('空输入守卫：无字幕/字幕非数组/空词典 → 空列表', () => {
    const wordMap = makeWordMap(['apple'])
    expect(extract({ subtitles: [], wordMap })).toEqual([])
    expect(extract({ subtitles: null, wordMap })).toEqual([])
    expect(extract({ subtitles: [{ en: 'apple' }], wordMap: new Map() })).toEqual([])
    expect(extract({ subtitles: [{ en: 'apple' }], wordMap: null })).toEqual([])
  })

  it('只提取词典命中的词：停用词/短词过滤、大小写归并去重、词形还原到原形词条', () => {
    // the 在词典中也仍被停用词过滤；go 在词典中但长度 <3 被过滤；
    // xyz/pie 不在词典中被过滤；goes 经词形还原命中 go 的词条
    const wordMap = makeWordMap(['the', 'apple', 'banana', 'cherry', 'go'])
    const subtitles = [
      { en: 'The apple and banana' },
      { en: 'the cherry Apple goes' },
      { en: 'go xyz pie' },
    ]

    const out = extract({ subtitles, wordMap })
    const byName = Object.fromEntries(out.map((e) => [e.word, e]))

    // 去重：Apple/apple 只算一次；未收 the/go
    expect(out.map((e) => e.word)).toEqual(['apple', 'banana', 'cherry', 'goes'])
    expect(byName.apple.firstIndex).toBe(0)
    expect(byName.goes.firstIndex).toBe(1)
    // 词形还原：goes 的词条数据是原形 go 的词条
    expect(byName.goes.wordData).toBe(wordMap.get('go'))
    expect(byName.apple.wordData).toBe(wordMap.get('apple'))
    // 未提供 dictSourcesMap → 空 Set、无主词典
    expect(byName.apple.dictIds).toEqual(new Set())
    expect(byName.apple.primaryDictId).toBeNull()
  })

  it('按词典优先级排序：多典取更优先者，无优先级/无出处排最后按首现顺序', () => {
    const wordMap = makeWordMap(['apple', 'banana', 'grape', 'orange'])
    const dictSourcesMap = new Map([
      ['banana', new Set(['cet4', 'tem8'])], // tem8 更靠前 → 主典 tem8
      ['apple', new Set(['junior'])],
      ['grape', new Set(['unknown-dict'])], // 不在优先级表 → 视为无优先级
      // orange 无条目 → 空 Set 兜底
    ])
    const subtitles = [{ en: 'apple banana grape' }, { en: 'orange' }]

    const out = extract({ subtitles, wordMap, dictSourcesMap })
    const byName = Object.fromEntries(out.map((e) => [e.word, e]))

    // banana(tem8) > apple(junior) > 无优先级组按 firstIndex：grape(0) > orange(1)
    expect(out.map((e) => e.word)).toEqual(['banana', 'apple', 'grape', 'orange'])
    expect(byName.banana.primaryDictId).toBe('tem8')
    expect(byName.grape.primaryDictId).toBeNull()
    expect(byName.orange.dictIds).toEqual(new Set())
    expect(byName.orange.primaryDictId).toBeNull()
  })
})
