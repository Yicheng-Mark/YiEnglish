// @vitest-environment jsdom
// 句子精解页测试：静态数据（grammarData.jsx → english_grammar_system.json）整体 vi.mock
// 换成最小 fixture，覆盖章节列表/详情路由、各视图展开渲染、例句高亮与省略句
// string situations 回归（旧代码 string.map TypeError 崩溃）。组件全真实，无网络层。
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const data = vi.hoisted(() => ({
  overview: {
    definition: '英语句子是由单词按语法规则组合而成的表达。',
    definitionEn: 'Sentence overview.',
    components: ['句子成分', '句子类型', '句子结构'],
    structures: ['S + V', 'S + V + O'],
  },
  sentenceElements: [
    {
      id: 'subject',
      name: '主语',
      nameEn: 'Subject',
      definition: '主语是句子陈述的对象。',
      definitionEn: 'The subject.',
      position: '通常位于句首',
      positionEn: 'sentence-initial',
      types: [
        {
          type: '名词作主语',
          typeEn: 'Noun as Subject',
          description: '名词直接充当主语。',
          example: 'The dog barks.',
          exampleMeaning: '狗叫。',
        },
      ],
      examples: [{ sentence: 'The dog runs fast.', subject: 'The dog', meaning: '狗跑得快。' }],
    },
  ],
  sentenceTypesByPurpose: [
    {
      id: 'declarativeSentence',
      name: '陈述句',
      nameEn: 'Declarative Sentence',
      definition: '陈述事实或观点的句子。',
      structure: 'S + V',
      punctuation: '.',
      note: '最常见的句型',
      examples: [{ sentence: 'I am here.', meaning: '我在这里。' }],
    },
  ],
  sentenceStructures: [
    {
      id: 'simpleSentence',
      name: '简单句',
      nameEn: 'Simple Sentence',
      definition: '只包含一个主谓结构。',
      examples: [{ sentence: 'She sings.', meaning: '她唱歌。' }],
    },
  ],
  clauses: {
    nounClauses: {
      name: '名词性从句',
      nameEn: 'Noun Clauses',
      definition: '在句中充当名词性成分的从句。',
      types: [
        {
          type: '宾语从句',
          typeEn: 'Object Clause',
          function: '作宾语',
          introducers: 'that / whether / if',
          examples: [
            {
              sentence: 'I know that he is right.',
              clause: 'that he is right',
              meaning: '我知道他是对的。',
            },
          ],
        },
      ],
    },
  },
  specialPatterns: {
    inversion: {
      name: '倒装',
      nameEn: 'Inversion',
      definition: '谓语或助动词置于主语之前。',
      types: [
        {
          type: '完全倒装',
          typeEn: 'Full Inversion',
          description: '整个谓语放在主语之前。',
          situations: [
            {
              situation: '地点副词开头',
              negativeWords: 'here/there',
              examples: [{ sentence: 'Here comes the bus.', meaning: '公交车来了。' }],
            },
          ],
        },
      ],
    },
    ellipsis: {
      name: '省略',
      nameEn: 'Ellipsis',
      definition: '省去句中可由上下文补足的成分。',
      types: [
        {
          type: '省略主语',
          typeEn: 'Omitting the Subject',
          // 真实数据（english_grammar_system.json 的 ellipsis.types）里 situations 是字符串
          situations: '祈使句中省略主语 you；口语中省略 I',
          examples: [{ sentence: '(You) Come in.', meaning: '请进。' }],
        },
      ],
    },
  },
}))

vi.mock('../data/grammarData.jsx', () => ({ sentenceAnalysis: data }))

import SentenceAnalysis from './SentenceAnalysis'

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/reading/grammar/sentence-analysis" element={<SentenceAnalysis />} />
        <Route path="/reading/grammar/sentence-analysis/:id" element={<SentenceAnalysis />} />
      </Routes>
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('SentenceAnalysis · 章节列表（无 id）', () => {
  it('渲染总览、核心维度/基本结构与五个板块卡片，卡片带条目数徽章', () => {
    renderAt('/reading/grammar/sentence-analysis')

    expect(screen.getByText('句子精解')).toBeTruthy()
    expect(screen.getByText('英语句子是由单词按语法规则组合而成的表达。')).toBeTruthy()
    expect(screen.getByText('核心维度')).toBeTruthy()
    // 「句子成分」「句子结构」各出现两次：overview 列表项 + 板块卡片标题
    expect(screen.getAllByText('句子成分').length).toBe(2)
    expect(screen.getAllByText('句子结构').length).toBe(2)
    expect(screen.getByText('基本结构')).toBeTruthy()
    expect(screen.getByText('S + V')).toBeTruthy() // overview.structures 项

    // 五个板块卡片；fixture 里 clauses 1 组、specialPatterns 2 组，其余各 1 项
    expect(screen.getByText('句子类型（按用途）')).toBeTruthy()
    expect(screen.getByText('从句')).toBeTruthy()
    expect(screen.getByText('特殊句式')).toBeTruthy()
    expect(screen.getAllByText('1 项').length).toBe(4)
    expect(screen.getByText('2 项')).toBeTruthy()
  })

  it('点击板块卡片导航到详情页（:id 路由）', () => {
    renderAt('/reading/grammar/sentence-analysis')
    fireEvent.click(screen.getByText('从句'))

    expect(screen.getByText('名词性从句')).toBeTruthy() // 详情内容出现
    expect(screen.getByText('句子精解')).toBeTruthy() // 返回按钮文案
  })

  it('未知 id 显示「未找到该章节」', () => {
    renderAt('/reading/grammar/sentence-analysis/nope')
    expect(screen.getByText('未找到该章节')).toBeTruthy()
  })
})

describe('SentenceAnalysis · 各详情视图', () => {
  it('elements：展开主语卡片显示定义/位置/类型与例句，高亮词渲染为独立高亮节点', () => {
    renderAt('/reading/grammar/sentence-analysis/elements')
    expect(screen.getByText('主语')).toBeTruthy()
    expect(screen.queryByText('主语是句子陈述的对象。')).toBeNull() // 未展开

    fireEvent.click(screen.getByText('主语'))
    expect(screen.getByText('主语是句子陈述的对象。')).toBeTruthy()
    expect(screen.getByText('通常位于句首')).toBeTruthy()
    expect(screen.getByText('名词作主语')).toBeTruthy()
    expect(screen.getByText('The dog barks.')).toBeTruthy() // 类型例句

    // 例句高亮：ex.subject 命中独立的 <span> 高亮节点，句子的剩余部分在同一 <p> 内
    const highlighted = screen.getByText('The dog')
    expect(highlighted.tagName).toBe('SPAN')
    expect(highlighted.closest('p').textContent).toBe('The dog runs fast.')
    expect(screen.getByText('狗跑得快。')).toBeTruthy()
  })

  it('typesByPurpose：展开陈述句显示结构/标点与例句，额外字符串键（note）动态渲染', () => {
    renderAt('/reading/grammar/sentence-analysis/typesByPurpose')
    fireEvent.click(screen.getByText('陈述句'))

    expect(screen.getByText('陈述事实或观点的句子。')).toBeTruthy()
    expect(screen.getByText('S + V')).toBeTruthy() // structure（code 节点）
    expect(screen.getByText('最常见的句型')).toBeTruthy() // 额外键 note 的值
    expect(screen.getByText('I am here.')).toBeTruthy()
  })

  it('clauses：展开宾语从句显示功能/引导词，例句按 clause 高亮', () => {
    renderAt('/reading/grammar/sentence-analysis/clauses')
    expect(screen.getByText('名词性从句')).toBeTruthy()

    fireEvent.click(screen.getByText('宾语从句'))
    expect(screen.getByText('作宾语')).toBeTruthy() // function
    expect(screen.getByText('that / whether / if')).toBeTruthy() // introducers
    expect(screen.getByText('that he is right')).toBeTruthy() // 高亮的从句片段
    expect(screen.getByText('我知道他是对的。')).toBeTruthy()
  })

  it('specialPatterns 倒装：situations 数组渲染场景与例句', () => {
    renderAt('/reading/grammar/sentence-analysis/specialPatterns')
    expect(screen.getByText('倒装')).toBeTruthy()

    fireEvent.click(screen.getByText('完全倒装'))
    expect(screen.getByText('整个谓语放在主语之前。')).toBeTruthy()
    expect(screen.getByText('地点副词开头')).toBeTruthy() // situation
    expect(screen.getByText('Here comes the bus.')).toBeTruthy()
  })

  it('省略句 situations 为字符串时展开不崩溃并渲染文字说明（回归：旧代码 string.map TypeError）', () => {
    renderAt('/reading/grammar/sentence-analysis/specialPatterns')
    expect(screen.getByText('省略')).toBeTruthy()

    // 旧代码 Array 判断缺失：string.length>0 为真 → string.map 不是函数 → 渲染崩溃
    fireEvent.click(screen.getByText('省略主语'))
    expect(screen.getByText('祈使句中省略主语 you；口语中省略 I')).toBeTruthy()
    expect(screen.getByText('(You) Come in.')).toBeTruthy()
    expect(screen.getByText('请进。')).toBeTruthy()
  })

  it('缺省字段不崩溃：无 types/examples 的简单句卡片展开只显示定义与例句', () => {
    renderAt('/reading/grammar/sentence-analysis/structures')
    fireEvent.click(screen.getByText('简单句'))
    expect(screen.getByText('只包含一个主谓结构。')).toBeTruthy()
    expect(screen.getByText('She sings.')).toBeTruthy()
  })
})
