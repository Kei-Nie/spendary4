// 账本核心逻辑：纯函数，不依赖 React 和浏览器存储，方便单元测试。

export const categories = [
  { name: '餐饮', color: 'clay' },
  { name: '交通', color: 'sage' },
  { name: '购物', color: 'blue' },
  { name: '休闲', color: 'gold' },
  { name: '其他', color: 'mauve' },
]

// 本地日期 → "YYYY-M-D"（月、日不补零），作为一天的唯一标识。
export function dateKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-')
}

// 按本地日历加减天数，跨月、跨年都正确。
export function shiftDay(date, offset) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset)
}

// 把用户输入的金额字符串转成整数「分」；不合法时返回 null。
// 规则：最多 7 位整数、2 位小数，必须大于 0；支持全角数字和逗号小数点。
export function parseAmount(input) {
  const normalized = String(input).normalize('NFKC').trim().replace(',', '.')
  if (!/^(?:\d{1,7}(?:\.\d{1,2})?|\.\d{1,2})$/.test(normalized) || Number(normalized) <= 0) return null
  return Math.round(Number(normalized) * 100)
}

// 过滤掉格式不对的记录，并把分类换成 categories 里的同一个对象。
export function sanitizeExpenses(saved) {
  if (!Array.isArray(saved)) return []

  return saved.flatMap((expense) => {
    const category = categories.find(({ name }) => name === expense?.category?.name)
    if (
      !category ||
      typeof expense.id !== 'string' ||
      typeof expense.day !== 'string' ||
      !Number.isSafeInteger(expense.cents) ||
      expense.cents <= 0 ||
      typeof expense.note !== 'string'
    ) return []
    return [{ ...expense, category }]
  })
}

// 返回新数组，不修改原数组。
export function addExpense(expenses, expense) {
  return [...expenses, expense]
}

// 只删除 id 匹配的那一条，返回新数组。
export function removeExpense(expenses, id) {
  return expenses.filter((expense) => expense.id !== id)
}

export function expensesForDay(expenses, day) {
  return expenses.filter((expense) => expense.day === day)
}

// 某一天的总额（分）。
export function dailyTotal(expenses, day) {
  return expensesForDay(expenses, day).reduce((sum, expense) => sum + expense.cents, 0)
}
