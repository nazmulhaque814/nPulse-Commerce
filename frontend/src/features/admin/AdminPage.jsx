import { useState } from 'react'
import { useBusiness } from '../../contexts/BusinessContext'
import { getSettings, saveSettings } from '../settings/settingsStorage'
import './AdminPage.css'

const ADMIN_ACCOUNTS_KEY = 'npulse-platform-businesses'

function getDemoBusinesses(currentBusinessId) {
  try {
    const stored = JSON.parse(localStorage.getItem(ADMIN_ACCOUNTS_KEY) || 'null')
    if (Array.isArray(stored) && stored.length > 0) return stored
  } catch {
    // ignore
  }

  const currentSettings = getSettings(currentBusinessId)
  return [
    {
      id: currentBusinessId,
      name: currentSettings.businessName || 'nPulse Store',
      ownerName: currentSettings.ownerName || 'Business Owner',
      plan: currentSettings.plan || 'free',
      status: 'Active',
      usersCount: 2,
    },
    {
      id: 'dhaka-threads',
      name: 'Dhaka Threads BD',
      ownerName: 'Nafis Mahmud',
      plan: 'premium',
      status: 'Active',
      usersCount: 5,
    },
    {
      id: 'chittagong-mart',
      name: 'Chittagong Mart',
      ownerName: 'Sadia Afrin',
      plan: 'free',
      status: 'Active',
      usersCount: 1,
    },
  ]
}

export default function AdminPage() {
  const { businessId } = useBusiness()
  const [businesses, setBusinesses] = useState(() =>
    getDemoBusinesses(businessId),
  )
  const [search, setSearch] = useState('')

  function persist(next) {
    setBusinesses(next)
    localStorage.setItem(ADMIN_ACCOUNTS_KEY, JSON.stringify(next))
  }

  function togglePlan(biz) {
    const nextPlan = biz.plan === 'premium' ? 'free' : 'premium'
    const next = businesses.map((item) =>
      item.id === biz.id ? { ...item, plan: nextPlan } : item,
    )
    persist(next)

    if (biz.id === businessId) {
      const s = getSettings(businessId)
      saveSettings(businessId, { ...s, plan: nextPlan })
    }
  }

  function toggleStatus(biz) {
    const nextStatus = biz.status === 'Active' ? 'Suspended' : 'Active'
    persist(
      businesses.map((item) =>
        item.id === biz.id ? { ...item, status: nextStatus } : item,
      ),
    )
  }

  const filtered = businesses.filter((b) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      b.name.toLowerCase().includes(q) ||
      b.ownerName.toLowerCase().includes(q)
    )
  })

  const premiumCount = businesses.filter((b) => b.plan === 'premium').length
  const freeCount = businesses.length - premiumCount
  const totalUsers = businesses.reduce((s, b) => s + Number(b.usersCount || 1), 0)

  return (
    <section className="admin-page">
      <div className="admin-heading">
        <div>
          <p className="admin-eyebrow">PLATFORM ADMINISTRATION</p>
          <h2>Platform Admin Console</h2>
          <p>
            Manage registered businesses, Free/Premium plans, and platform
            health.
          </p>
        </div>
      </div>

      <div className="admin-summary">
        <article className="admin-summary-card">
          <span>Total Businesses</span>
          <strong>{businesses.length}</strong>
        </article>
        <article className="admin-summary-card">
          <span>Premium Plans</span>
          <strong>{premiumCount}</strong>
        </article>
        <article className="admin-summary-card">
          <span>Free Plans</span>
          <strong>{freeCount}</strong>
        </article>
        <article className="admin-summary-card">
          <span>Platform Users</span>
          <strong>{totalUsers}</strong>
        </article>
      </div>

      <div className="admin-section">
        <div className="admin-toolbar">
          <input
            type="search"
            placeholder="Search business or owner..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search businesses"
          />
          <span>{filtered.length} accounts</span>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Business</th>
                <th>Owner</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Users</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((biz) => (
                <tr key={biz.id}>
                  <td data-label="Business">
                    <strong>{biz.name}</strong>
                    <small>{biz.id}</small>
                  </td>
                  <td data-label="Owner">{biz.ownerName}</td>
                  <td data-label="Plan">
                    <span
                      className={`admin-pill ${
                        biz.plan === 'premium' ? 'premium' : 'free'
                      }`}
                    >
                      {biz.plan === 'premium' ? 'Premium' : 'Free'}
                    </span>
                  </td>
                  <td data-label="Status">
                    <span
                      className={`admin-pill ${
                        biz.status === 'Active' ? 'active' : 'suspended'
                      }`}
                    >
                      {biz.status}
                    </span>
                  </td>
                  <td data-label="Users">{biz.usersCount}</td>
                  <td data-label="Actions">
                    <div className="admin-actions">
                      <button type="button" onClick={() => togglePlan(biz)}>
                        {biz.plan === 'premium' ? 'Set Free' : 'Set Premium'}
                      </button>
                      <button
                        type="button"
                        className="danger"
                        onClick={() => toggleStatus(biz)}
                      >
                        {biz.status === 'Active' ? 'Suspend' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
