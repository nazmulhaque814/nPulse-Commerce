import { useCallback, useEffect, useMemo, useState } from 'react'
import { useBusiness } from '../../../contexts/BusinessContext'
import { getEmployees } from '../../employees/employeeStorage'
import { getExpenses, addExpense, deleteExpense } from './expenseStorage'
import './ExpensesPage.css'

const CATEGORIES = [
  'Employee Salary',
  'Courier & Delivery',
  'Rent & Utilities',
  'Marketing & Ads',
  'Packaging',
  'Operations',
  'Other',
]

const initialForm = {
  title: '',
  category: 'Operations',
  amount: '',
  date: new Date().toISOString().slice(0, 10),
  employeeName: '',
  notes: '',
}

function formatCurrency(value) {
  return `৳${Number(value || 0).toLocaleString('en-BD', {
    maximumFractionDigits: 2,
  })}`
}

export default function ExpensesPage() {
  const { businessId } = useBusiness()
  const [expenses, setExpenses] = useState(getExpenses)
  const [employees] = useState(() => getEmployees(businessId))
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')

  const loadExpenses = useCallback(() => {
    setExpenses(getExpenses())
  }, [])

  useEffect(() => {
    const handleUpdate = () => loadExpenses()
    window.addEventListener('npulse-expenses-updated', handleUpdate)
    return () => {
      window.removeEventListener('npulse-expenses-updated', handleUpdate)
    }
  }, [loadExpenses])

  const filteredExpenses = useMemo(() => {
    const query = search.trim().toLowerCase()
    return expenses.filter((item) => {
      const matchesSearch =
        !query ||
        (item.title || '').toLowerCase().includes(query) ||
        (item.employeeName || '').toLowerCase().includes(query) ||
        (item.notes || '').toLowerCase().includes(query)

      const matchesCategory =
        categoryFilter === 'All' || item.category === categoryFilter

      return matchesSearch && matchesCategory
    })
  }, [expenses, search, categoryFilter])

  const totalAmount = expenses.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0,
  )

  const employeeExpenseTotal = expenses
    .filter((item) => item.category === 'Employee Salary' || item.employeeName)
    .reduce((sum, item) => sum + Number(item.amount || 0), 0)

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    setError('')

    try {
      addExpense(form)
      setForm({
        ...initialForm,
        date: new Date().toISOString().slice(0, 10),
      })
      loadExpenses()
    } catch (err) {
      setError(err.message || 'Could not record expense.')
    }
  }

  function handleDelete(item) {
    if (!window.confirm(`Delete expense "${item.title}"?`)) return
    deleteExpense(item.id)
    loadExpenses()
  }

  return (
    <section className="expenses-page">
      <div className="expenses-header">
        <div>
          <p className="expenses-eyebrow">FINANCE MANAGEMENT</p>
          <h2>Expenses</h2>
          <p>Record employee salaries, delivery fees, rent, and other costs.</p>
        </div>

        <button
          type="button"
          className="expenses-back-button"
          onClick={() => {
            window.location.hash = '#finance'
          }}
        >
          ← Back to Finance
        </button>
      </div>

      <div className="expenses-summary">
        <article className="expenses-summary-card">
          <span>Total Recorded Expenses</span>
          <strong>{formatCurrency(totalAmount)}</strong>
        </article>

        <article className="expenses-summary-card">
          <span>Employee Expenses</span>
          <strong>{formatCurrency(employeeExpenseTotal)}</strong>
        </article>

        <article className="expenses-summary-card">
          <span>Total Entries</span>
          <strong>{expenses.length}</strong>
        </article>
      </div>

      <form className="expenses-form-card" onSubmit={handleSubmit}>
        <h3>Add New Expense</h3>

        <div className="expenses-form-grid">
          <label>
            Expense Title *
            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              placeholder="e.g. Office Rent, Courier Charge"
              required
            />
          </label>

          <label>
            Category
            <select
              name="category"
              value={form.category}
              onChange={handleChange}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label>
            Amount (৳) *
            <input
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              value={form.amount}
              onChange={handleChange}
              placeholder="1500"
              required
            />
          </label>

          <label>
            Date *
            <input
              name="date"
              type="date"
              value={form.date}
              onChange={handleChange}
              required
            />
          </label>

          <label>
            Related Employee (Optional)
            <select
              name="employeeName"
              value={form.employeeName}
              onChange={handleChange}
            >
              <option value="">None</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.name}>
                  {emp.name} ({emp.role})
                </option>
              ))}
            </select>
          </label>

          <label>
            Notes
            <input
              name="notes"
              value={form.notes}
              onChange={handleChange}
              placeholder="Optional description"
            />
          </label>
        </div>

        {error && (
          <p className="expenses-error" role="alert">
            {error}
          </p>
        )}

        <div className="expenses-form-actions">
          <button type="submit" className="expenses-save-button">
            + Record Expense
          </button>
        </div>
      </form>

      <div className="expenses-table-card">
        <div className="expenses-filters">
          <input
            type="search"
            placeholder="Search expenses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search expenses"
          />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="expenses-empty">
            <p>No expenses recorded yet.</p>
          </div>
        ) : (
          <div className="expenses-table-wrap">
            <table className="expenses-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Employee</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredExpenses.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.title}</strong>
                      {item.notes && <small>{item.notes}</small>}
                    </td>
                    <td>{item.category}</td>
                    <td>{item.employeeName || '—'}</td>
                    <td>{item.date}</td>
                    <td>
                      <strong>{formatCurrency(item.amount)}</strong>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="expenses-delete-btn"
                        onClick={() => handleDelete(item)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
