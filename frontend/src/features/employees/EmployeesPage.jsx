import { useCallback, useEffect, useMemo, useState } from 'react'
import { useBusiness } from '../../contexts/BusinessContext'
import { apiRequest } from '../../services/apiClient'
import {
  DEFAULT_PERMISSIONS,
  getEmployees,
  addEmployee,
  updateEmployee,
  deleteEmployee,
} from './employeeStorage'
import './EmployeesPage.css'

const ROLES = ['Moderator', 'Packing Staff', 'Manager', 'Sales', 'Delivery']

const initialForm = {
  name: '',
  phone: '',
  email: '',
  password: '',
  role: 'Moderator',
  salary: '',
  status: 'Active',
  imageUrl: '',
  permissions: { ...DEFAULT_PERMISSIONS },
}

function formatCurrency(value) {
  return `৳${Number(value || 0).toLocaleString('en-BD', {
    maximumFractionDigits: 2,
  })}`
}

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => {
      const image = new Image()

      image.onload = () => {
        const maxSize = 700
        const scale = Math.min(
          1,
          maxSize / Math.max(image.width, image.height),
        )

        const canvas = document.createElement('canvas')
        canvas.width = Math.round(image.width * scale)
        canvas.height = Math.round(image.height * scale)

        const context = canvas.getContext('2d')
        context.drawImage(image, 0, 0, canvas.width, canvas.height)

        resolve(canvas.toDataURL('image/jpeg', 0.8))
      }

      image.onerror = () => reject(new Error('Could not load this image.'))
      image.src = reader.result
    }

    reader.onerror = () => reject(new Error('Could not read this image.'))
    reader.readAsDataURL(file)
  })
}

export default function EmployeesPage() {
  const { businessId, canViewPurchaseCost, isAuthenticated } = useBusiness()

  const [employees, setEmployees] = useState(() => getEmployees(businessId))
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [selectedEmployee, setSelectedEmployee] = useState(null)
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')
  const [imageLoading, setImageLoading] = useState(false)

  const loadEmployees = useCallback(() => {
    setEmployees(getEmployees(businessId))
  }, [businessId])

  useEffect(() => {
    const handleUpdate = () => loadEmployees()
    window.addEventListener('npulse-employees-updated', handleUpdate)
    return () => {
      window.removeEventListener('npulse-employees-updated', handleUpdate)
    }
  }, [loadEmployees])

  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return employees

    return employees.filter((emp) =>
      [emp.name, emp.phone, emp.email, emp.role].some((v) =>
        String(v || '').toLowerCase().includes(query),
      ),
    )
  }, [employees, search])

  const activeCount = employees.filter((e) => e.status === 'Active').length
  const totalSalary = employees
    .filter((e) => e.status === 'Active')
    .reduce((sum, e) => sum + Number(e.salary || 0), 0)
  const costAccessCount = employees.filter(
    (e) => e.permissions?.canViewPurchaseCost,
  ).length

  function openAddForm() {
    setEditingId(null)
    setForm({
      ...initialForm,
      permissions: { ...DEFAULT_PERMISSIONS },
    })
    setError('')
    setShowForm(true)
  }

  function openEditForm(emp) {
    setSelectedEmployee(null)
    setEditingId(emp.id)
    setForm({
      name: emp.name || '',
      phone: emp.phone || '',
      email: emp.email || '',
      role: emp.role || 'Moderator',
      salary: String(emp.salary ?? ''),
      status: emp.status || 'Active',
      imageUrl: emp.imageUrl || '',
      permissions: {
        ...DEFAULT_PERMISSIONS,
        ...(emp.permissions || {}),
      },
    })
    setError('')
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setEditingId(null)
    setForm(initialForm)
    setError('')
  }

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function handleImageChange(event) {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.')
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('Image size must be less than 10 MB.')
      return
    }

    setImageLoading(true)
    setError('')

    try {
      const imageUrl = await compressImage(file)
      setForm((prev) => ({ ...prev, imageUrl }))
    } catch (err) {
      setError(err.message || 'Could not upload image.')
    } finally {
      setImageLoading(false)
      event.target.value = ''
    }
  }

  function togglePermission(key) {
    setForm((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [key]: !prev.permissions[key],
      },
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (imageLoading) {
      setError('Please wait until photo upload completes.')
      return
    }

    try {
      const payload = {
        ...form,
        salary: Number(form.salary || 0),
      }
      delete payload.password

      if (!editingId && isAuthenticated && form.email.trim() && form.password) {
        const dbRole = form.role.toLowerCase().replace(/\s+/g, '_')
        await apiRequest('/employees', {
          method: 'POST',
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            phone: form.phone,
            password: form.password,
            role: dbRole,
            salary: Number(form.salary || 0),
            imageUrl: form.imageUrl || '',
            permissions: form.permissions,
          }),
        })
      }

      if (editingId) {
        updateEmployee(businessId, editingId, payload)
      } else {
        addEmployee(businessId, payload)
      }
      loadEmployees()
      closeForm()
    } catch (err) {
      setError(err.message || 'Could not save employee.')
    }
  }

  function handleDelete(emp) {
    if (!window.confirm(`Remove "${emp.name}" from employees?`)) return
    deleteEmployee(businessId, emp.id)
    setSelectedEmployee(null)
    loadEmployees()
  }

  return (
    <section className="employees-page">
      <div className="employees-heading">
        <div>
          <p className="employees-eyebrow">TEAM & PERMISSIONS</p>
          <h2>Employees</h2>
          <p>
            Manage moderators, packing staff, salaries, and access permissions.
          </p>
        </div>

        {canViewPurchaseCost && (
          <button
            type="button"
            className="employees-add-button"
            onClick={openAddForm}
          >
            + Add Employee
          </button>
        )}
      </div>

      <div className="employees-summary">
        <article className="employees-summary-card">
          <span>Total Staff</span>
          <strong>{employees.length}</strong>
          <small>{activeCount} active</small>
        </article>

        <article className="employees-summary-card">
          <span>Monthly Payroll</span>
          <strong>
            {canViewPurchaseCost ? formatCurrency(totalSalary) : 'Hidden'}
          </strong>
          <small>Active employees</small>
        </article>

        <article className="employees-summary-card">
          <span>Purchase Cost Access</span>
          <strong>{costAccessCount}</strong>
          <small>Staff with cost permission</small>
        </article>
      </div>

      <div className="employees-section">
        <div className="employees-section-heading">
          <div>
            <h3>Team Members</h3>
            <p>Click any employee card to view full profile details.</p>
          </div>
          <span>{filteredEmployees.length} members</span>
        </div>

        <div className="employees-toolbar">
          <input
            type="search"
            placeholder="Search by name, phone, or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search employees"
          />
        </div>

        {filteredEmployees.length === 0 ? (
          <div className="employees-empty">
            <span>👤</span>
            <h4>No employees yet</h4>
            <p>
              Add moderators or packing staff and configure their permissions.
            </p>
          </div>
        ) : (
          <div className="employees-card-grid">
            {filteredEmployees.map((emp) => (
              <article
                key={emp.id}
                className="employee-card"
                onClick={() => setSelectedEmployee(emp)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setSelectedEmployee(emp)
                  }
                }}
              >
                <div className="employee-card-top">
                  <div className="employee-avatar-wrap">
                    {emp.imageUrl ? (
                      <img src={emp.imageUrl} alt={emp.name} />
                    ) : (
                      <span>{getInitials(emp.name)}</span>
                    )}
                  </div>

                  <div className="employee-card-title">
                    <h4>{emp.name}</h4>
                    <span className="employee-role-label">{emp.role}</span>
                  </div>

                  <span
                    className={`emp-status-badge ${
                      emp.status === 'Active' ? 'is-active' : 'is-inactive'
                    }`}
                  >
                    {emp.status}
                  </span>
                </div>

                <div className="employee-card-meta">
                  <span>📞 {emp.phone}</span>
                  {canViewPurchaseCost && (
                    <strong>{formatCurrency(emp.salary)} / mo</strong>
                  )}
                </div>

                <div className="permission-badges">
                  {emp.permissions?.canCreateOrders && (
                    <span className="perm-badge">Orders</span>
                  )}
                  {emp.permissions?.canManageInventory && (
                    <span className="perm-badge">Inventory</span>
                  )}
                  {emp.permissions?.canViewPurchaseCost && (
                    <span className="perm-badge perm-warn">Purchase Cost</span>
                  )}
                  {emp.permissions?.canViewFinance && (
                    <span className="perm-badge">Finance</span>
                  )}
                </div>

                <small className="employee-card-hint">
                  Click to view details →
                </small>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Employee Details Modal */}
      {selectedEmployee && (
        <div
          className="employees-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedEmployee(null)
          }}
        >
          <div
            className="employees-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-details-title"
          >
            <div className="employees-modal-heading">
              <div className="employee-details-header">
                <div className="employee-avatar-wrap large">
                  {selectedEmployee.imageUrl ? (
                    <img
                      src={selectedEmployee.imageUrl}
                      alt={selectedEmployee.name}
                    />
                  ) : (
                    <span>{getInitials(selectedEmployee.name)}</span>
                  )}
                </div>
                <div>
                  <h3 id="employee-details-title">{selectedEmployee.name}</h3>
                  <p>
                    {selectedEmployee.role} ·{' '}
                    <span
                      className={`emp-status-badge ${
                        selectedEmployee.status === 'Active'
                          ? 'is-active'
                          : 'is-inactive'
                      }`}
                    >
                      {selectedEmployee.status}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="employees-close-button"
                onClick={() => setSelectedEmployee(null)}
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            <div className="employee-details-grid">
              <div>
                <span>Phone</span>
                <strong>{selectedEmployee.phone}</strong>
              </div>
              <div>
                <span>Email</span>
                <strong>{selectedEmployee.email || '—'}</strong>
              </div>
              {canViewPurchaseCost && (
                <div>
                  <span>Monthly Salary</span>
                  <strong>{formatCurrency(selectedEmployee.salary)}</strong>
                </div>
              )}
              <div>
                <span>Joined</span>
                <strong>
                  {selectedEmployee.createdAt
                    ? new Date(selectedEmployee.createdAt).toLocaleDateString()
                    : '—'}
                </strong>
              </div>
            </div>

            <div className="employees-permissions-box">
              <h4>Assigned Permissions</h4>
              <div className="permission-badges">
                {selectedEmployee.permissions?.canCreateOrders && (
                  <span className="perm-badge">Create & Manage Orders</span>
                )}
                {selectedEmployee.permissions?.canManageInventory && (
                  <span className="perm-badge">Stock Availability</span>
                )}
                {selectedEmployee.permissions?.canViewPurchaseCost && (
                  <span className="perm-badge perm-warn">
                    View Purchase Cost
                  </span>
                )}
                {selectedEmployee.permissions?.canViewFinance && (
                  <span className="perm-badge">Finance & Reports</span>
                )}
              </div>
            </div>

            {canViewPurchaseCost && (
              <div className="employees-form-actions">
                <button
                  type="button"
                  className="employees-danger-button"
                  onClick={() => handleDelete(selectedEmployee)}
                >
                  Delete
                </button>
                <button
                  type="button"
                  className="employees-add-button"
                  onClick={() => openEditForm(selectedEmployee)}
                >
                  Edit Employee
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Employee Modal */}
      {showForm && (
        <div
          className="employees-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeForm()
          }}
        >
          <div
            className="employees-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-form-title"
          >
            <div className="employees-modal-heading">
              <div>
                <h3 id="employee-form-title">
                  {editingId ? 'Edit Employee' : 'Add Employee'}
                </h3>
                <p>Upload photo and assign role, salary & permissions.</p>
              </div>
              <button
                type="button"
                className="employees-close-button"
                onClick={closeForm}
                aria-label="Close form"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="employee-photo-upload">
                <div className="employee-avatar-wrap large">
                  {form.imageUrl ? (
                    <img src={form.imageUrl} alt="Employee preview" />
                  ) : (
                    <span>{getInitials(form.name || 'EM')}</span>
                  )}
                </div>

                <div className="employee-photo-controls">
                  <label className="employee-upload-btn">
                    {imageLoading ? 'Processing...' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      hidden
                    />
                  </label>
                  {form.imageUrl && (
                    <button
                      type="button"
                      className="employee-remove-photo-btn"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, imageUrl: '' }))
                      }
                    >
                      Remove Photo
                    </button>
                  )}
                </div>
              </div>

              <div className="employees-form-grid">
                <label>
                  Full Name *
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="e.g. Tariqul Islam"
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
                  Email Address {isAuthenticated && !editingId ? '*' : ''}
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="staff@example.com"
                    required={isAuthenticated && !editingId}
                  />
                </label>

                {!editingId && (
                  <label>
                    Login Password {isAuthenticated ? '*' : '(For Cloud Login)'}
                    <input
                      name="password"
                      type="password"
                      value={form.password}
                      onChange={handleChange}
                      placeholder="Set moderator login password"
                      required={isAuthenticated}
                    />
                  </label>
                )}

                <label>
                  Role
                  <select name="role" value={form.role} onChange={handleChange}>
                    {ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Monthly Salary (৳)
                  <input
                    name="salary"
                    type="number"
                    min="0"
                    step="1"
                    value={form.salary}
                    onChange={handleChange}
                    placeholder="12000"
                  />
                </label>

                <label>
                  Status
                  <select
                    name="status"
                    value={form.status}
                    onChange={handleChange}
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </label>
              </div>

              <div className="employees-permissions-box">
                <h4>Access Permissions</h4>
                <label className="perm-checkbox">
                  <input
                    type="checkbox"
                    checked={Boolean(form.permissions.canCreateOrders)}
                    onChange={() => togglePermission('canCreateOrders')}
                  />
                  <span>Create & manage orders</span>
                </label>
                <label className="perm-checkbox">
                  <input
                    type="checkbox"
                    checked={Boolean(form.permissions.canManageInventory)}
                    onChange={() => togglePermission('canManageInventory')}
                  />
                  <span>View & adjust stock availability</span>
                </label>
                <label className="perm-checkbox">
                  <input
                    type="checkbox"
                    checked={Boolean(form.permissions.canViewPurchaseCost)}
                    onChange={() => togglePermission('canViewPurchaseCost')}
                  />
                  <span>View Purchase Cost & Unit Cost (Owner sensitive)</span>
                </label>
                <label className="perm-checkbox">
                  <input
                    type="checkbox"
                    checked={Boolean(form.permissions.canViewFinance)}
                    onChange={() => togglePermission('canViewFinance')}
                  />
                  <span>View Finance & Profit Reports</span>
                </label>
              </div>

              {error && (
                <p className="employees-form-error" role="alert">
                  {error}
                </p>
              )}

              <div className="employees-form-actions">
                <button
                  type="button"
                  className="employees-cancel-button"
                  onClick={closeForm}
                >
                  Cancel
                </button>
                <button type="submit" className="employees-add-button">
                  {editingId ? 'Update Employee' : 'Save Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
