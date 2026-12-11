// Spendary 和 Supabase expenses 表之间的读写。纯逻辑都在 ledger.js 里。
// 只用 publishable key + 当前登录会话；能访问哪些行由数据库的 RLS 决定。
import { fromRow, fromRows, parseStoredExpenses, toRow } from './ledger.js'
import { supabase } from './supabase.js'

const table = 'expenses'
const columns = 'id, spent_on, cents, category, note'
export const legacyStorageKey = 'spendary.expenses'

function check({ data, error }) {
  if (error) throw error
  return data
}

export async function fetchExpenses(userId) {
  const rows = check(await supabase
    .from(table)
    .select(columns)
    .eq('user_id', userId)
    .order('spent_on')
    .order('created_at'))
  return fromRows(rows)
}

export async function insertExpense(userId, expense) {
  const row = check(await supabase
    .from(table)
    .insert({ ...toRow(expense), user_id: userId })
    .select(columns)
    .single())
  const saved = fromRow(row)
  if (!saved) throw new Error('Unexpected row returned from Supabase')
  return saved
}

export async function deleteExpense(userId, id) {
  check(await supabase.from(table).delete().eq('user_id', userId).eq('id', id))
}

// 第一次进入云端版本时，把这个浏览器里旧的 localStorage 记录搬到当前账号名下。
// 只有云端写入成功后才删除浏览器副本；按 id 去重，重复执行也不会多出记录。
export async function migrateLocalExpenses(userId) {
  let saved
  try {
    saved = window.localStorage.getItem(legacyStorageKey)
  } catch {
    return 0
  }
  const expenses = parseStoredExpenses(saved)
  if (expenses.length === 0) return 0

  check(await supabase
    .from(table)
    .upsert(expenses.map((expense) => ({ ...toRow(expense), user_id: userId })), { onConflict: 'id', ignoreDuplicates: true }))

  try {
    window.localStorage.removeItem(legacyStorageKey)
  } catch {
    // 云端已经保存成功；浏览器副本删不掉也不影响数据，下次再试。
  }
  return expenses.length
}
