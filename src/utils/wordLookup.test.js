// wordLookup 词形还原测试：findWordInMap 的 10 组 fallback 顺序与去双写辅音。
import { describe, it, expect } from 'vitest'
import { dedoubleConsonant, findWordInMap } from './wordLookup.js'

function makeMap(names) {
  const map = new Map()
  for (const n of names) map.set(n, { name: n })
  return map
}

describe('dedoubleConsonant', () => {
  it('词尾双写辅音去掉一个', () => {
    expect(dedoubleConsonant('runn')).toBe('run')
    expect(dedoubleConsonant('stopp')).toBe('stop')
    expect(dedoubleConsonant('bigg')).toBe('big')
  })

  it('非双写辅音 / 双元音 / 过短返回 null', () => {
    expect(dedoubleConsonant('cat')).toBeNull()
    expect(dedoubleConsonant('book')).toBeNull() // oo 是元音
    expect(dedoubleConsonant('ab')).toBeNull()
  })
})

describe('findWordInMap', () => {
  it('精确命中（大小写不敏感）优先于一切 fallback', () => {
    // lay 在不规则表里映射为 lie；词库若收录了 lay 本身，精确匹配必须赢
    const map = makeMap(['lay', 'lie'])
    expect(findWordInMap('lay', map).name).toBe('lay')
    expect(findWordInMap('LAY', map).name).toBe('lay')
  })

  it('不规则动词表还原（went → go）', () => {
    const map = makeMap(['go'])
    expect(findWordInMap('went', map).name).toBe('go')
  })

  it.each([
    ['studies', 'study'], // -ies → -y
    ['runs', 'run'], // -s
    ['boxes', 'box'], // -es
    ['carried', 'carry'], // -ied → -y
    ['played', 'play'], // -ed
    ['enabled', 'enable'], // -d（strip -ed 失败后 strip -d）
    ['stopped', 'stop'], // -ed + 去双写
    ['running', 'run'], // -ing + 去双写
    ['making', 'make'], // -ing + 补 e
    ['studying', 'study'], // -ying → -y
    ['seriously', 'serious'], // -ly
    ['happily', 'happy'], // -ily → -y
    ['bigger', 'big'], // -er + 去双写
    ['easier', 'easy'], // -ier → -y
    ['biggest', 'big'], // -est + 去双写
    ['knives', 'knife'], // -ves → -fe
    ['wives', 'wife'], // -ves → -fe
    ['leaves', 'leaf'], // -ves → -f
    ['halves', 'half'], // -ves → -f
    ['wolves', 'wolf'], // -ves → -f
    ['women', 'woman'], // -men → -man
    ['firemen', 'fireman'], // -men → -man
  ])('%s → %s', (inflected, base) => {
    const map = makeMap([base])
    expect(findWordInMap(inflected, map).name).toBe(base)
  })

  it('所有 fallback 都未命中时返回 null', () => {
    const map = makeMap(['dog'])
    expect(findWordInMap('xyzqjing', map)).toBeNull()
  })
})

describe('findWordInMap · 边界与顺序', () => {
  it('-ying 的两种还原都尝试：dying → die（回归：旧代码 -ie 变体算出 dyie 查不到）', () => {
    const map = makeMap(['die'])
    expect(findWordInMap('dying', map).name).toBe('die')
  })

  it('lying / tying 同样还原到 lie / tie（-ie 变形动词）', () => {
    const map = makeMap(['lie', 'tie'])
    expect(findWordInMap('lying', map).name).toBe('lie')
    expect(findWordInMap('tying', map).name).toBe('tie')
  })

  it('-s 优先于 -es：shoes → shoe 而非 sho（fallback 数组序）', () => {
    // 词库里同时有 shoe 和 sho 时，数组序保证 shoe（先入队）胜出
    const map = makeMap(['shoe', 'sho'])
    expect(findWordInMap('shoes', map).name).toBe('shoe')
  })

  it('不规则表命中但词库无原形时，继续走普通 fallback 规则', () => {
    // was → be 不在词库：不能就此返回 null/undefined，要继续尝试 -s 系规则
    const map = makeMap(['wa']) // 极端构造：-s strip 得 wa 命中
    expect(findWordInMap('was', map).name).toBe('wa')
  })

  it('不规则词基不在词库且 fallback 也未命中 → null（不抛错）', () => {
    const map = makeMap(['dog'])
    expect(findWordInMap('went', map)).toBeNull()
  })

  it('返回的是词库 Map 中的原对象（引用同一），消费方可原地读全部字段', () => {
    const entry = { name: 'apple', trans: ['[n] 苹果'], usphone: 'ˈæpl' }
    const map = new Map([['apple', entry]])
    expect(findWordInMap('APPLE', map)).toBe(entry)
  })

  it('空词库 Map 一律 null，不抛错', () => {
    const map = new Map()
    expect(findWordInMap('apple', map)).toBeNull()
    expect(findWordInMap('went', map)).toBeNull()
  })
})
