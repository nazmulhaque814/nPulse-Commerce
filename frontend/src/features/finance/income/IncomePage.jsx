
import { useEffect, useMemo, useState } from 'react'

import {
  addIncome,
  deleteIncome,
  getOtherIncome,
  updateIncome,
} from './incomeService.js'

import './IncomePage.css'

const categories = [
  'Service Income',
  'Delivery Income',
  'Other Business Income',
  'Commission',
  'Investment Income',
  'Other',
]

const paymentMethods = [
  'Cash',
  'Bank Transfer',
  'bKash',
  'Nagad',
  'Upay',
  'Card',
  'Other',
]

const initialForm = {
  title: '',
  category: 'Other Business Income',
  amount: '',
  date: new Date().toISOString().slice(0, 10),
  paymentMethod: 'Cash',
  description: '',
}

function formatCurrency(value) {
  return `৳${Number(value || 0).toLocaleString('en-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function IncomePage() {
  const [incomeList, setIncomeList] = useState(getOtherIncome)
  const [form, setForm] = useState(initialForm)
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [stockFilter, setStockFilter] = useState('all')
const [showAllProducts, setShowAllProducts] = useState(false)
const [selectedProduct, setSelectedProduct] = useState(null)

  function refreshIncome() {
    setIncomeList(getOtherIncome())
  }

  useEffect(() => {
    function handleIncomeUpdate() {
      refreshIncome()
    }

    window.addEventListener(
      'npulse-income-updated',
      handleIncomeUpdate,
    )

    return () => {
      window.removeEventListener(
        'npulse-income-updated',
        handleIncomeUpdate,
      )
    }
  }, [])

  const totalIncome = useMemo(
    () =>
      incomeList.reduce(
        (total, item) => total + Number(item.amount || 0),
        0,
      ),
    [incomeList],
  )

  const filteredIncome = useMemo(() => {
    return incomeList.filter((item) => {
      const matchesSearch = [
        item.title,
        item.category,
        item.paymentMethod,
      ]
        .join(' ')
        .toLowerCase()
        .includes(searchTerm.toLowerCase())

      const matchesCategory =
        categoryFilter === 'All' ||
        item.category === categoryFilter

      return matchesSearch && matchesCategory
    })
  }, [incomeList, searchTerm, categoryFilter])

  function handleFormChange(event) {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  function openAddForm() {
    setEditingId(null)
    setForm({
      ...initialForm,
      date: new Date().toISOString().slice(0, 10),
    })
    setShowForm(true)
  }

  function openEditForm(item) {
    setEditingId(item.id)

    setForm({
      title: item.title,
      category: item.category,
      amount: String(item.amount),
      date: item.date,
      paymentMethod: item.paymentMethod,
      description: item.description || '',
    })

    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setEditingId(null)
    setForm(initialForm)
  }

  function handleSubmit(event) {
    event.preventDefault()

    const amount = Number(form.amount)

    if (!form.title.trim()) {
      alert('Please enter an income title.')
      return
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      alert('Please enter a valid amount greater than zero.')
      return
    }

    if (!form.date) {
      alert('Please select an income date.')
      return
    }

    if (editingId) {
      updateIncome(editingId, form)
    } else {
      addIncome(form)
    }

    closeForm()
    refreshIncome()
  }

  function handleDelete(id) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this income entry?',
    )

    if (!confirmed) return

    deleteIncome(id)
    refreshIncome()
  }

  return (
    <div className="income-page">
      <div className="income-page-header">
        <div>
          <h2>Income Management</h2>
          <p>Track and manage your other business income.</p>
        </div>

        <button
          className="income-primary-button"
          type="button"
          onClick={openAddForm}
        >
          + Add Income
        </button>
      </div>

      <section className="income-summary-card">
        <div>
          <span>Total Other Income</span>
          <h3>{formatCurrency(totalIncome)}</h3>
          <p>{incomeList.length} recorded income entries</p>
        </div>

        <div className="income-summary-icon">৳</div>
      </section>

      {showForm && (
        <section className="income-form-card">
          <div className="income-form-heading">
            <div>
              <h3>{editingId ? 'Edit Income' : 'Add New Income'}</h3>
              <p>Enter the details of your business income.</p>
            </div>

            <button
              className="income-close-button"
              type="button"
              onClick={closeForm}
              aria-label="Close form"
            >
              ×
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="income-form-grid">
              <label>
                Income Title *
                <input
                  name="title"
                  value={form.title}
                  onChange={handleFormChange}
                  placeholder="e.g. Website service income"
                  required
                />
              </label>

              <label>
                Category *
                <select
                  name="category"
                  value={form.category}
                  onChange={handleFormChange}
                  required
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Amount (BDT) *
                <input
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.amount}
                  onChange={handleFormChange}
                  placeholder="Enter amount"
                  required
                />
              </label>

              <label>
                Income Date *
                <input
                  name="date"
                  type="date"
                  value={form.date}
                  onChange={handleFormChange}
                  required
                />
              </label>

              <label>
                Payment Method *
                <select
                  name="paymentMethod"
                  value={form.paymentMethod}
                  onChange={handleFormChange}
                  required
                >
                  {paymentMethods.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </label>

              <label className="income-full-width">
                Description
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleFormChange}
                  placeholder="Additional details (optional)"
                  rows="3"
                />
              </label>
            </div>

            <div className="income-form-actions">
              <button
                type="button"
                className="income-secondary-button"
                onClick={closeForm}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="income-primary-button"
              >
                {editingId ? 'Update Income' : 'Save Income'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="income-table-card">
        <div className="income-table-heading">
          <div>
            <h3>Income History</h3>
            <p>View all your recorded other income entries.</p>
          </div>
        </div>

        <div className="income-filters">
          <input
            type="search"
            placeholder="Search income..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />

          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="All">All Categories</option>

            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        <div className="income-table-wrapper">
          <table className="income-table">
            <thead>
              <tr>
                <th>Income Details</th>
                <th>Category</th>
                <th>Date</th>
                <th>Payment Method</th>
                <th>Amount</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredIncome.length === 0 ? (
                <tr>
                  <td colSpan="6" className="income-empty-state">
                    {incomeList.length === 0
                      ? 'No income entries yet. Click Add Income to get started.'
                      : 'No matching income entries found.'}
                  </td>
                </tr>
              ) : (
                filteredIncome.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.title}</strong>
                      {item.description && (
                        <small>{item.description}</small>
                      )}
                    </td>

                    <td>{item.category}</td>
                    <td>{item.date}</td>
                    <td>{item.paymentMethod}</td>

                    <td className="income-amount">
                      {formatCurrency(item.amount)}
                    </td>

                    <td>
                      <div className="income-row-actions">
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="income-table-footer">
          Showing {filteredIncome.length} of {incomeList.length} entries
        </div>
      </section>
    </div>
  )
}

export default IncomePage
