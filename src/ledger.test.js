import { describe, expect, it } from 'vitest'
import {
  addExpense,
  categories,
  dailyTotal,
  dateKey,
  expensesForDay,
  parseAmount,
  removeExpense,
  sanitizeExpenses,
  shiftDay,
} from './ledger.js'

const food = categories[0]
const transport = categories[1]

function sample() {
  return [
    { id: 'a', day: '2026-3-1', cents: 1250, category: food, note: '午饭' },
    { id: 'b', day: '2026-3-1', cents: 400, category: transport, note: '' },
    { id: 'c', day: '2026-2-28', cents: 999, category: food, note: '' },
  ]
}

describe('dateKey', () => {
  it('不补零，月份从 1 开始', () => {
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-1-5')
  })
})

describe('shiftDay', () => {
  it('跨月往前一天', () => {
    expect(dateKey(shiftDay(new Date(2026, 2, 1), -1))).toBe('2026-2-28')
  })

  it('跨年往后一天', () => {
    expect(dateKey(shiftDay(new Date(2026, 11, 31), 1))).toBe('2027-1-1')
  })
})

describe('parseAmount', () => {
  it('把元转成整数分', () => {
    expect(parseAmount('12.5')).toBe(1250)
    expect(parseAmount('19.99')).toBe(1999)
    expect(parseAmount('0.1')).toBe(10)
    expect(parseAmount('.5')).toBe(50)
  })

  it('支持全角数字、逗号小数点和首尾空格', () => {
    expect(parseAmount('１２.５')).toBe(1250)
    expect(parseAmount('12,5')).toBe(1250)
    expect(parseAmount(' 8 ')).toBe(800)
  })

  it('拒绝 0、负数、非数字、超过 2 位小数和超过 7 位整数', () => {
    for (const input of ['', '0', '0.00', '-1', 'abc', '1.005', '12345678']) {
      expect(parseAmount(input)).toBeNull()
    }
  })
})

describe('sanitizeExpenses', () => {
  it('不是数组时返回空数组', () => {
    expect(sanitizeExpenses(null)).toEqual([])
    expect(sanitizeExpenses({})).toEqual([])
  })

  it('丢掉分类未知、金额非正整数或缺字段的记录', () => {
    const saved = [
      { id: 'ok', day: '2026-3-1', cents: 100, category: { name: '餐饮' }, note: '' },
      { id: 'bad-category', day: '2026-3-1', cents: 100, category: { name: '旅行' }, note: '' },
      { id: 'zero', day: '2026-3-1', cents: 0, category: { name: '餐饮' }, note: '' },
      { id: 'float', day: '2026-3-1', cents: 1.5, category: { name: '餐饮' }, note: '' },
      { id: 'no-note', day: '2026-3-1', cents: 100, category: { name: '餐饮' } },
    ]
    expect(sanitizeExpenses(saved).map((expense) => expense.id)).toEqual(['ok'])
  })

  it('把分类换成 categories 里的同一个对象', () => {
    const [expense] = sanitizeExpenses([
      { id: 'x', day: '2026-3-1', cents: 100, category: { name: '交通', color: 'wrong' }, note: '' },
    ])
    expect(expense.category).toBe(transport)
  })
})

describe('addExpense', () => {
  it('追加到末尾并且不修改原数组', () => {
    const before = sample()
    const added = { id: 'd', day: '2026-3-1', cents: 300, category: food, note: '' }
    const after = addExpense(before, added)
    expect(after).toHaveLength(4)
    expect(after.at(-1)).toBe(added)
    expect(before).toHaveLength(3)
  })
})

describe('removeExpense', () => {
  it('只删除 id 匹配的那一条', () => {
    expect(removeExpense(sample(), 'b').map((expense) => expense.id)).toEqual(['a', 'c'])
  })

  it('id 不存在时什么都不删', () => {
    expect(removeExpense(sample(), 'zzz')).toHaveLength(3)
  })
})

describe('expensesForDay', () => {
  it('只返回当天的记录，保持原顺序', () => {
    expect(expensesForDay(sample(), '2026-3-1').map((expense) => expense.id)).toEqual(['a', 'b'])
  })
})

describe('dailyTotal', () => {
  it('只统计当天，单位是分', () => {
    expect(dailyTotal(sample(), '2026-3-1')).toBe(1650)
    expect(dailyTotal(sample(), '2026-2-28')).toBe(999)
  })

  it('没有记录的日子是 0', () => {
    expect(dailyTotal(sample(), '2026-3-2')).toBe(0)
  })

  it('删除一条后总额随之减少', () => {
    expect(dailyTotal(removeExpense(sample(), 'a'), '2026-3-1')).toBe(400)
  })
})
