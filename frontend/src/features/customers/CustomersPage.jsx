import { useCallback, useEffect, useMemo, useState } from 'react'
import { useBusiness } from '../../contexts/BusinessContext'
import {
  getCustomerDirectory,
  addCustomer,
  updateCustomer,
  deleteCustomer,
} from './customerStorage'
import './CustomersPage.css'

const initialForm = {
  name: '',
  phone: '',
  email: '',
  address: '',
  notes: '',
}

function formatCurrency(value) {
  return `৳${Number(value || 0).toLocaleString('en-BD', {
    maximumFractionDigits: 2,
  })}`
}

export default function CustomersPage() {
  const { businessId } = useBusiness()

  const [customers, setCustomers] = useState(() =>
    getCustomerDirectory(businessId),
  )
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  const [showForm, setShowForm] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')

  const [selectedCustomer, setSelectedCustomer] = useState(null)

  const loadCustomers = useCallback(() => {
    setCustomers(getCustomerDirectory(businessId))
  }, [businessId])

  useEffect(() => {
    const handleUpdate = () => loadCustomers()

    window.addEventListener('npulse-customers-updated', handleUpdate)
    window.addEventListener('npulse-orders-updated', handleUpdate)

    return () => {
      window.removeEventListener('npulse-customers-updated', handleUpdate)
      window.removeEventListener('npulse-orders-updated', handleUpdate)
    }
  }, [loadCustomers])

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase()

    return customers.filter((customer) => {
      const matchesSearch =
        !query ||
        (customer.name || '').toLowerCase().includes(query) ||
        (customer.phone || '').toLowerCase().includes(query) ||
        (customer.email || '').toLowerCase().includes(query)

      const matchesFilter =
        filter === 'all' ||
        (filter === 'due' && customer.totalDue > 0) ||
        (filter === 'repeat' && customer.totalOrders > 1)

      return matchesSearch && matchesFilter
    })
  }, [customers, search, filter])

  const totalCustomers = customers.length
  const dueCustomers = customers.filter((c) => c.totalDue > 0).length
  const totalSales = customers.reduce((sum, c) => sum + c.totalSpent, 0)
  const totalReceivable = customers.reduce((sum, c) => sum + c.totalDue, 0)

  function openAddForm() {
    setEditingCustomer(null)
    setForm(initialForm)
    setError('')
    setShowForm(true)
  }

  function openEditForm(customer) {
    setEditingCustomer(customer)
    setForm({
      name: customer.name || '',
      phone: customer.phone === '—' ? '' : customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
      notes: customer.notes || '',
    })
    setError('')
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setEditingCustomer(null)
    setForm(initialForm)
    setError('')
  }

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    setError('')

    try {
      if (editingCustomer?.isSaved) {
        updateCustomer(businessId, editingCustomer.id, form)
      } else {
        addCustomer(businessId, form)
      }
      loadCustomers()
      closeForm()
    } catch (err) {
      setError(err.message || 'Could not save customer.')
    }
  }

  function handleDelete(customer) {
    if (!customer.isSaved) return

    if (
      !window.confirm(
        `Remove "${customer.name}" from saved customer profiles? Order history will remain intact.`,
      )
    ) {
      return
    }

    deleteCustomer(businessId, customer.id)
    loadCustomers()
  }

  return (
    <section className="customers-page">
      <div className="customers-heading">
        <div>
          <p className="customers-eyebrow">CUSTOMER DATABASE</p>
          <h2>Customers</h2>
          <p>Manage customer profiles, dues, and complete order history.</p>
        </div>

        <button
          type="button"
          className="customers-add-button"
          onClick={openAddForm}
        >
          + Add Customer
        </button>
      </div>

      <div className="customers-summary">
        <article className="customers-summary-card">
          <span>Total Customers</span>
          <strong>{totalCustomers}</strong>
          <small>Saved & order buyers</small>
        </article>

        <article className="customers-summary-card">
          <span>Customers with Due</span>
          <strong>{dueCustomers}</strong>
          <small>Pending payments</small>
        </article>

        <article className="customers-summary-card">
          <span>Total Customer Sales</span>
          <strong>{formatCurrency(totalSales)}</strong>
          <small>Excluding cancelled orders</small>
        </article>

        <article className="customers-summary-card highlight-due">
          <span>Total Receivable</span>
          <strong>{formatCurrency(totalReceivable)}</strong>
          <small>Amount due from customers</small>
        </article>
      </div>

      <div className="customers-section">
        <div className="customers-section-heading">
          <div>
            <h3>Customer Directory</h3>
            <p>Click any customer to inspect their order history.</p>
          </div>
          <span>{filteredCustomers.length} customers</span>
        </div>

        <div className="customers-toolbar">
          <input
            type="search"
            placeholder="Search by name, phone, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search customers"
          />

          <div className="customers-filter-tabs">
            {[
              { id: 'all', label: 'All' },
              { id: 'due', label: 'Has Due' },
              { id: 'repeat', label: 'Repeat Buyers' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={filter === tab.id ? 'active' : ''}
                onClick={() => setFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredCustomers.length === 0 ? (
          <div className="customers-empty">
            <span>👥</span>
            <h4>No customers found</h4>
            <p>Add a customer or create an order to populate your directory.</p>
          </div>
        ) : (
          <div className="customers-table-wrap">
            <table className="customers-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Orders</th>
                  <th>Total Spent</th>
                  <th>Due</th>
                  <th>Last Order</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredCustomers.map((customer) => (
                  <tr key={customer.id}>
                    <td data-label="Customer">
                      <strong>{customer.name}</strong>
                      <span>{customer.email || 'No email'}</span>
                    </td>

                    <td data-label="Phone">{customer.phone}</td>

                    <td data-label="Orders">
                      {customer.totalOrders} ({customer.completedOrders} completed)
                    </td>

                    <td data-label="Total Spent">
                      <strong>{formatCurrency(customer.totalSpent)}</strong>
                    </td>

                    <td data-label="Due">
                      <span
                        className={`customer-due-badge ${
                          customer.totalDue > 0 ? 'has-due' : 'settled'
                        }`}
                      >
                        {formatCurrency(customer.totalDue)}
                      </span>
                    </td>

                    <td data-label="Last Order">
                      {customer.lastOrderDate || '—'}
                    </td>

                    <td data-label="Actions">
                      <div className="customers-row-actions">
                        <button
                          type="button"
                          onClick={() => setSelectedCustomer(customer)}
                        >
                          History
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(customer)}
                        >
                          {customer.isSaved ? 'Edit' : 'Save'}
                        </button>
                        {customer.isSaved && (
                          <button
                            type="button"
                            className="danger"
                            onClick={() => handleDelete(customer)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <div
          className="customers-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeForm()
          }}
        >
          <div
            className="customers-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-form-title"
          >
            <div className="customers-modal-heading">
              <div>
                <h3 id="customer-form-title">
                  {editingCustomer?.isSaved
                    ? 'Edit Customer'
                    : 'Add Customer'}
                </h3>
                <p>Save customer contact and delivery details.</p>
              </div>
              <button
                type="button"
                className="customers-close-button"
                onClick={closeForm}
                aria-label="Close form"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="customers-form-grid">
                <label>
                  Customer Name *
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="e.g. Rahim Ahmed"
                    required
                  />
                </label>

                <label>
                  Phone Number *
                  <input
                    name="phone"
                    type="tel"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="01712345678"
                    required
                  />
                </label>

                <label>
                  Email Address
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="customer@example.com"
                  />
                </label>

                <label>
                  Address
                  <input
                    name="address"
                    value={form.address}
                    onChange={handleChange}
                    placeholder="Delivery address"
                  />
                </label>

                <label className="customers-full-width">
                  Notes
                  <textarea
                    name="notes"
                    rows="3"
                    value={form.notes}
                    onChange={handleChange}
                    placeholder="Optional notes about this customer..."
                  />
                </label>
              </div>

              {error && (
                <p className="customers-form-error" role="alert">
                  {error}
                </p>
              )}

              <div className="customers-form-actions">
                <button
                  type="button"
                  className="customers-cancel-button"
                  onClick={closeForm}
                >
                  Cancel
                </button>
                <button type="submit" className="customers-add-button">
                  {editingCustomer?.isSaved ? 'Update Customer' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedCustomer && (
        <div
          className="customers-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedCustomer(null)
          }}
        >
          <div
            className="customers-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-history-title"
          >
            <div className="customers-modal-heading">
              <div>
                <h3 id="customer-history-title">{selectedCustomer.name}</h3>
                <p>
                  {selectedCustomer.phone}
                  {selectedCustomer.email ? ` · ${selectedCustomer.email}` : ''}
                </p>
              </div>
              <button
                type="button"
                className="customers-close-button"
                onClick={() => setSelectedCustomer(null)}
                aria-label="Close history"
              >
                ×
              </button>
            </div>

            <div className="customer-history-stats">
              <div>
                <span>Orders</span>
                <strong>{selectedCustomer.totalOrders}</strong>
              </div>
              <div>
                <span>Total Spent</span>
                <strong>{formatCurrency(selectedCustomer.totalSpent)}</strong>
              </div>
              <div>
                <span>Total Due</span>
                <strong>{formatCurrency(selectedCustomer.totalDue)}</strong>
              </div>
            </div>

            {selectedCustomer.orders.length === 0 ? (
              <div className="customers-empty">
                <p>No orders placed by this customer yet.</p>
              </div>
            ) : (
              <div className="customer-history-list">
                {selectedCustomer.orders.map((order) => (
                  <div className="customer-history-item" key={order.id}>
                    <div>
                      <strong>
                        #{order.id} · {order.product} ({order.items} items)
                      </strong>
                      <span>
                        {order.date} · Status: {order.status}
                        {order.batchCode ? ` · Batch: ${order.batchCode}` : ''}
                      </span>
                    </div>
                    <div>
                      <strong>{formatCurrency(order.amount)}</strong>
                      {order.dueAmount > 0 && (
                        <small className="due-text">
                          Due: {formatCurrency(order.dueAmount)}
                        </small>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
