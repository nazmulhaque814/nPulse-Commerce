import { pushToBackend } from '../../../services/cloudSync'

const EXPENSES_KEY = 'npulse-expenses'

export function getExpenses() {
  try {
    const stored = localStorage.getItem(EXPENSES_KEY)
    const parsed = stored ? JSON.parse(stored) : []
    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    console.error('Could not load expenses:', error)
    return []
  }
}

export function saveExpenses(expenses) {
  localStorage.setItem(EXPENSES_KEY, JSON.stringify(expenses))
  window.dispatchEvent(new Event('npulse-expenses-updated'))
}

export function addExpense(expense) {
  const title = expense.title?.trim()
  const amount = Number(expense.amount)

  if (!title) {
    throw new Error('Expense title is required.')
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Expense amount must be greater than zero.')
  }

  const expenses = getExpenses()
  const newExpense = {
    id: crypto.randomUUID(),
    title,
    category: expense.category || 'Operations',
    amount,
    date: expense.date || new Date().toISOString().slice(0, 10),
    employeeName: expense.employeeName?.trim() || '',
    notes: expense.notes?.trim() || '',
    createdAt: new Date().toISOString(),
  }

  saveExpenses([newExpense, ...expenses])
  pushToBackend('/finance/expenses', 'POST', newExpense)
  return newExpense
}

export function deleteExpense(expenseId) {
  const expenses = getExpenses()
  saveExpenses(expenses.filter((item) => item.id !== expenseId))
  pushToBackend(`/finance/expenses/${expenseId}`, 'DELETE')
}
