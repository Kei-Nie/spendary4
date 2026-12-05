import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import './App.css'

const categories = [
  { name: '餐饮', color: 'clay' },
  { name: '交通', color: 'sage' },
  { name: '购物', color: 'blue' },
  { name: '休闲', color: 'gold' },
  { name: '其他', color: 'mauve' },
]

const expenseStorageKey = 'spendary.expenses'
const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })
const fullDateFormat = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })
const moneyFormat = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })

function dateKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-')
}

function shiftDay(date, offset) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset)
}

function formatMoney(cents) {
  return moneyFormat.format(cents / 100)
}

function readExpenses() {
  const saved = JSON.parse(window.localStorage.getItem(expenseStorageKey) ?? '[]')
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

function loadExpenses() {
  try {
    return readExpenses()
  } catch {
    return []
  }
}

function Sheet({ title, children, onDismiss, initialFocusRef, storageError }) {
  const dialogRef = useRef(null)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    initialFocusRef?.current?.setAttribute('autofocus', '')
    dialog.showModal()
    return () => dialog.close()
  }, [initialFocusRef])

  return (
    <dialog
      ref={dialogRef}
      className="sheet"
      aria-labelledby="sheet-title"
      onCancel={(event) => {
        event.preventDefault()
        onDismiss()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss()
      }}
    >
      <div className="sheet-body">
        <span className="sheet-handle" aria-hidden="true" />
        <div className="sheet-header">
          <h2 id="sheet-title">{title}</h2>
          <button type="button" className="icon-button close-button" aria-label="关闭" onClick={onDismiss}>×</button>
        </div>
        {storageError && <p className="storage-error field-error" role="alert">{storageError}</p>}
        {children}
      </div>
    </dialog>
  )
}

function ExpenseForm({ onSave, onDismiss, storageError }) {
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState(categories.at(-1))
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const amountRef = useRef(null)

  function handleSubmit(event) {
    event.preventDefault()
    const normalized = amount.normalize('NFKC').trim().replace(',', '.')
    if (!/^(?:\d{1,7}(?:\.\d{1,2})?|\.\d{1,2})$/.test(normalized) || Number(normalized) <= 0) {
      setError('请输入大于 0 的金额，最多 7 位整数和 2 位小数。')
      amountRef.current.focus()
      return
    }

    onSave({ cents: Math.round(Number(normalized) * 100), category, note: note.trim() })
  }

  return (
    <Sheet title="记一笔" onDismiss={onDismiss} initialFocusRef={amountRef} storageError={storageError}>
      <form className="expense-form" noValidate onSubmit={handleSubmit}>
        <div>
          <label className="field-label" htmlFor="amount">金额</label>
          <div className="amount-field">
            <span aria-hidden="true">¥</span>
            <input
              id="amount"
              ref={amountRef}
              required
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={amount}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'amount-error' : undefined}
              onChange={(event) => {
                setAmount(event.target.value)
                setError('')
              }}
            />
          </div>
          {error && <p className="field-error" id="amount-error" role="alert">{error}</p>}
        </div>
        <fieldset className="category-field">
          <legend className="field-label">分类</legend>
          <div className="category-options">
            {categories.map((option) => (
              <label className="category-option" key={option.name}>
                <input
                  type="radio"
                  name="category"
                  checked={category === option}
                  onChange={() => setCategory(option)}
                />
                <span><i className={'category-color ' + option.color} />{option.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label className="field-label" htmlFor="note">备注 <span className="optional">选填</span></label>
          <textarea id="note" rows="2" value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
        <button className="primary-button" type="submit">保存消费</button>
      </form>
    </Sheet>
  )
}

function ExpenseDetails({ expense, onDismiss, onDelete, storageError }) {
  return (
    <Sheet title="消费详情" onDismiss={onDismiss} storageError={storageError}>
      <div className="expense-details">
        <div className="detail-amount">{formatMoney(expense.cents)}</div>
        <div className="detail-category"><i className={'category-color ' + expense.category.color} />{expense.category.name}</div>
        {expense.note && <p className="detail-note">{expense.note}</p>}
        <button type="button" className="delete-button" onClick={() => onDelete(expense.id)}>删除消费</button>
      </div>
    </Sheet>
  )
}

export default function App() {
  const [today, setToday] = useState(() => new Date())
  const [chosenDay, setChosenDay] = useState(null)
  const selectedDay = chosenDay ?? today
  const [expenses, setExpenses] = useState(loadExpenses)
  const [sheet, setSheet] = useState(null)
  const [storageError, setStorageError] = useState('')
  const addButton = useRef(null)
  const sheetTrigger = useRef(null)
  const newDot = useRef(null)

  const selectedKey = dateKey(selectedDay)
  const isToday = selectedKey === dateKey(today)
  const dailyExpenses = expenses.filter((expense) => expense.day === selectedKey)
  const total = dailyExpenses.reduce((sum, expense) => sum + expense.cents, 0)

  useEffect(() => {
    const syncToday = () => setToday(new Date())
    const untilMidnight = shiftDay(today, 1).getTime() - Date.now()
    const timer = window.setTimeout(syncToday, Math.max(0, untilMidnight))
    window.addEventListener('focus', syncToday)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', syncToday)
    }
  }, [today])

  useEffect(() => {
    function syncExpenses(event) {
      if (event.storageArea === window.localStorage && (event.key === expenseStorageKey || event.key === null)) {
        setExpenses(loadExpenses())
      }
    }

    window.addEventListener('storage', syncExpenses)
    return () => window.removeEventListener('storage', syncExpenses)
  }, [])

  useEffect(() => {
    if (sheet) return
    if (newDot.current !== null) {
      document.getElementById('expense-' + newDot.current)?.focus({ preventScroll: true })
      newDot.current = null
    } else {
      sheetTrigger.current?.focus({ preventScroll: true })
    }
    sheetTrigger.current = null
  }, [sheet])

  function showSheet(event, value) {
    sheetTrigger.current = event.currentTarget
    setStorageError('')
    setSheet(value)
  }

  function updateExpenses(update) {
    try {
      const nextExpenses = update(readExpenses())
      window.localStorage.setItem(expenseStorageKey, JSON.stringify(nextExpenses))
      setExpenses(nextExpenses)
      return true
    } catch {
      setStorageError('无法更新本地记录，请检查浏览器存储设置后重试。')
      return false
    }
  }

  function saveExpense(values) {
    const expense = { ...values, day: selectedKey, id: crypto.randomUUID() }
    if (!updateExpenses((previous) => [...previous, expense])) return
    newDot.current = expense.id
    setSheet(null)
  }

  function deleteExpense(id) {
    if (!updateExpenses((previous) => previous.filter((expense) => expense.id !== id))) return
    sheetTrigger.current = addButton.current
    setSheet(null)
  }

  const dismissSheet = () => setSheet(null)

  return (
    <div className="journal">
      <header className="brand">
        <div className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></div>
        <h1>Spendary</h1>
        <span>消费日记</span>
      </header>

      <main className="journal-layout">
        <section className="daily-panel" aria-labelledby="selected-date">
          <nav className="date-nav" aria-label="按天浏览">
            <button type="button" className="icon-button" aria-label="前一天" onClick={() => setChosenDay(shiftDay(selectedDay, -1))}>
              <span className="chevron previous" aria-hidden="true" />
            </button>
            <div className="date-label">
              <h2 id="selected-date">{(selectedDay.getFullYear() === today.getFullYear() ? dateFormat : fullDateFormat).format(selectedDay)}</h2>
              {isToday ? <span>今天</span> : <button type="button" onClick={() => setChosenDay(null)}>回到今天</button>}
            </div>
            <button type="button" className="icon-button" aria-label="后一天" disabled={isToday} onClick={() => {
              const nextDay = shiftDay(selectedDay, 1)
              setChosenDay(dateKey(nextDay) === dateKey(today) ? null : nextDay)
            }}>
              <span className="chevron" aria-hidden="true" />
            </button>
          </nav>

          <div className="daily-summary" aria-live="polite" aria-atomic="true">
            <div>
              <div className="summary-label">{isToday ? '今日总额' : '当日总额'}</div>
              <div className="summary-amount">{formatMoney(total)}</div>
            </div>
            <span className="expense-count">{dailyExpenses.length} 笔</span>
          </div>

          <div className="add-area">
            <button ref={addButton} type="button" className="primary-button add-button" onClick={(event) => showSheet(event, { type: 'add' })}>
              <span aria-hidden="true">＋</span> 记一笔
            </button>
          </div>
        </section>

        <section className="map-panel" aria-labelledby="map-title">
          <div className="map-heading"><h2 id="map-title">消费地图</h2></div>
          <div className="map-paper">
            {dailyExpenses.length === 0 ? (
              <div className="empty-map">
                <div className="empty-illustration" aria-hidden="true">
                  <div className="paper-sheet"><i /><i /><i /></div>
                  <div className="paper-spark" />
                </div>
                <p>{isToday ? '记下今天的第一笔消费' : '这一天还没有消费记录'}</p>
              </div>
            ) : (
              <ul className="dot-grid">
                {dailyExpenses.map((expense) => (
                  <li key={expense.id}>
                    <button
                      id={'expense-' + expense.id}
                      type="button"
                      className={'expense-dot ' + expense.category.color}
                      aria-label={expense.category.name + ' ' + formatMoney(expense.cents) + (expense.note ? ' ' + expense.note : '')}
                      onClick={(event) => showSheet(event, { type: 'details', expense })}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <ul className="map-legend" aria-label="分类图例">
            {categories.map(({ name, color }) => (
              <li key={name}><i className={'category-color ' + color} />{name}</li>
            ))}
          </ul>
        </section>
      </main>

      {sheet?.type === 'add' && <ExpenseForm onSave={saveExpense} onDismiss={dismissSheet} storageError={storageError} />}
      {sheet?.type === 'details' && <ExpenseDetails expense={sheet.expense} onDismiss={dismissSheet} onDelete={deleteExpense} storageError={storageError} />}
    </div>
  )
}
