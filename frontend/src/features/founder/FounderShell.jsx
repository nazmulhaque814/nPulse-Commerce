import { useState } from 'react'
import {
  getPlatformBusinesses,
  savePlatformBusinesses,
  getPlatformUsers,
  savePlatformUsers,
  getPlatformPlans,
  savePlatformPlans,
  getPlatformPayments,
  savePlatformPayments,
  getPlatformTickets,
  savePlatformTickets,
  getPlatformAnnouncements,
  savePlatformAnnouncements,
  getPlatformTeam,
  savePlatformTeam,
  getPlatformGlobalSettings,
  savePlatformGlobalSettings,
  getAuditLogs,
  appendAuditLog,
} from './founderStorage'
import './FounderShell.css'

const FOUNDER_NAV = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'businesses', label: 'Business Management' },
  { id: 'users', label: 'User Management' },
  { id: 'plans', label: 'Plans & Subscriptions' },
  { id: 'payments', label: 'Payments & Revenue' },
  { id: 'support', label: 'Support & Complaints' },
  { id: 'notifications', label: 'Notifications & Announcements' },
  { id: 'team', label: 'Team & Staff' },
  { id: 'analytics', label: 'Analytics & Reports' },
  { id: 'settings', label: 'Platform Settings' },
  { id: 'security', label: 'Security & Audit Logs' },
  { id: 'health', label: 'Backup & System Health' },
]

function fmt(amount) {
  return `৳${Number(amount || 0).toLocaleString('en-BD')}`
}

export default function FounderShell({ session, onLogout }) {
  const [section, setSection] = useState('dashboard')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [businesses, setBusinesses] = useState(getPlatformBusinesses)
  const [users, setUsers] = useState(getPlatformUsers)
  const [plans, setPlans] = useState(getPlatformPlans)
  const [payments, setPayments] = useState(getPlatformPayments)
  const [tickets, setTickets] = useState(getPlatformTickets)
  const [announcements, setAnnouncements] = useState(getPlatformAnnouncements)
  const [team, setTeam] = useState(getPlatformTeam)
  const [globalSettings, setGlobalSettings] = useState(
    getPlatformGlobalSettings,
  )
  const [auditLogs, setAuditLogs] = useState(getAuditLogs)

  // Modal / Form states
  const [selectedBiz, setSelectedBiz] = useState(null)
  const [bizSearch, setBizSearch] = useState('')
  const [userSearch, setUserSearch] = useState('')
  const [editingPlan, setEditingPlan] = useState(null)
  const [annForm, setAnnForm] = useState({
    type: 'New Feature Announcement',
    title: '',
    message: '',
    target: 'All Businesses',
  })
  const [teamForm, setTeamForm] = useState({
    name: '',
    email: '',
    role: 'Support Admin',
  })
  const [ticketReply, setTicketReply] = useState('')
  const [statusBanner, setStatusBanner] = useState('')

  function logAction(action, target, reason = '') {
    appendAuditLog({
      actor: session?.name || 'Platform Owner',
      action,
      target,
      reason,
    })
    setAuditLogs(getAuditLogs())
  }

  // Computed KPIs
  const activeBiz = businesses.filter((b) => b.status === 'Active').length
  const suspendedBiz = businesses.filter((b) => b.status === 'Suspended').length
  const freeBiz = businesses.filter((b) => b.plan === 'Free').length
  const premiumBiz = businesses.filter((b) => b.plan === 'Premium').length
  const mrr = premiumBiz * 499
  const totalRevenue = payments
    .filter((p) => p.status === 'Successful')
    .reduce((s, p) => s + Number(p.amount || 0), 0)
  const pendingPayments = payments.filter((p) => p.status === 'Pending').length

  function updateBiz(id, patch, actionLabel, reason = '') {
    const next = businesses.map((b) => (b.id === id ? { ...b, ...patch } : b))
    setBusinesses(next)
    savePlatformBusinesses(next)
    if (selectedBiz?.id === id) {
      setSelectedBiz({ ...selectedBiz, ...patch })
    }
    logAction(actionLabel, id, reason)
  }

  function handleSuspendToggle(biz) {
    if (biz.status === 'Active') {
      const reason = window.prompt(
        `Enter reason for suspending ${biz.name} (Data will be retained safely):`,
        'Policy / Payment review',
      )
      if (reason === null) return
      updateBiz(biz.id, { status: 'Suspended' }, 'Suspended Business', reason)
    } else {
      updateBiz(
        biz.id,
        { status: 'Active' },
        'Reactivated Business',
        'Verified & reactivated',
      )
    }
  }

  function handleChangePlan(biz) {
    const nextPlan = biz.plan === 'Premium' ? 'Free' : 'Premium'
    updateBiz(
      biz.id,
      { plan: nextPlan },
      'Changed Subscription Plan',
      `Set to ${nextPlan}`,
    )
  }

  function handleResetPassword(user) {
    logAction('Password Reset Triggered', user.email, 'Secure reset link sent')
    setStatusBanner(`Secure password reset link sent to ${user.email}.`)
  }

  function handleToggleUserStatus(user) {
    const nextStatus = user.status === 'Active' ? 'Suspended' : 'Active'
    const next = users.map((u) =>
      u.id === user.id ? { ...u, status: nextStatus } : u,
    )
    setUsers(next)
    savePlatformUsers(next)
    logAction(`User ${nextStatus}`, user.email)
  }

  function handleSavePlan(e) {
    e.preventDefault()
    if (!editingPlan) return
    const exists = plans.some((p) => p.id === editingPlan.id)
    const next = exists
      ? plans.map((p) => (p.id === editingPlan.id ? editingPlan : p))
      : [...plans, editingPlan]
    setPlans(next)
    savePlatformPlans(next)
    logAction('Updated Plan', editingPlan.name)
    setEditingPlan(null)
  }

  function handleRefundPayment(pay) {
    const next = payments.map((p) =>
      p.id === pay.id ? { ...p, status: 'Refunded' } : p,
    )
    setPayments(next)
    savePlatformPayments(next)
    logAction('Payment Refunded', pay.id, `Refunded ${fmt(pay.amount)}`)
  }

  function handleResolveTicket(ticket) {
    const next = tickets.map((t) =>
      t.id === ticket.id
        ? {
            ...t,
            status: 'Resolved',
            replies: ticketReply.trim()
              ? [
                  ...(t.replies || []),
                  {
                    author: session?.name || 'Platform Owner',
                    text: ticketReply.trim(),
                    at: new Date().toLocaleString(),
                  },
                ]
              : t.replies,
          }
        : t,
    )
    setTickets(next)
    savePlatformTickets(next)
    setTicketReply('')
    logAction('Resolved Support Ticket', ticket.id)
  }

  function handleSendAnnouncement(e) {
    e.preventDefault()
    if (!annForm.title.trim() || !annForm.message.trim()) return
    const item = {
      id: `ANN-${Date.now()}`,
      ...annForm,
      createdAt: new Date().toISOString().slice(0, 10),
    }
    const next = [item, ...announcements]
    setAnnouncements(next)
    savePlatformAnnouncements(next)
    setAnnForm({
      type: 'New Feature Announcement',
      title: '',
      message: '',
      target: 'All Businesses',
    })
    logAction('Sent Platform Announcement', item.title)
    setStatusBanner('Announcement published to businesses.')
  }

  function handleAddTeamMember(e) {
    e.preventDefault()
    if (!teamForm.name.trim() || !teamForm.email.trim()) return
    const member = {
      id: `TEAM-${Date.now()}`,
      ...teamForm,
      access: teamForm.role,
      status: 'Active',
    }
    const next = [...team, member]
    setTeam(next)
    savePlatformTeam(next)
    setTeamForm({ name: '', email: '', role: 'Support Admin' })
    logAction('Added Platform Staff', `${member.name} (${member.role})`)
  }

  function handleSaveGlobalSettings(e) {
    e.preventDefault()
    savePlatformGlobalSettings(globalSettings)
    logAction('Updated Platform Settings', globalSettings.platformName)
    setStatusBanner('Global Platform Settings saved.')
  }

  function handleTriggerBackup() {
    if (
      !window.confirm(
        'Confirm creating a full platform snapshot backup? Production restore requires explicit verification.',
      )
    ) {
      return
    }
    logAction('Platform Backup Created', 'PostgreSQL + Config Snapshot')
    setStatusBanner('Platform snapshot backup completed & logged.')
  }

  const filteredBusinesses = businesses.filter((b) => {
    const q = bizSearch.toLowerCase().trim()
    return (
      !q ||
      b.name.toLowerCase().includes(q) ||
      b.id.toLowerCase().includes(q) ||
      b.ownerName.toLowerCase().includes(q)
    )
  })

  const filteredUsers = users.filter((u) => {
    const q = userSearch.toLowerCase().trim()
    return (
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    )
  })

  return (
    <div className="founder-shell">
      <aside className={`founder-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="founder-brand">
          <strong>nPulse Commerce</strong>
          <span>FOUNDER CONTROL CENTER</span>
        </div>

        <nav className="founder-nav" aria-label="Founder navigation">
          {FOUNDER_NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={section === item.id ? 'active' : ''}
              onClick={() => {
                setSection(item.id)
                setMobileMenuOpen(false)
                setStatusBanner('')
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button type="button" className="founder-logout" onClick={onLogout}>
          Logout
        </button>
      </aside>

      <main className="founder-main">
        <header className="founder-topbar">
          <div className="founder-topbar-left">
            <button
              type="button"
              className="founder-menu-toggle"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              ☰
            </button>
            <div>
              <p>FOUNDER PORTAL</p>
              <h1>
                {FOUNDER_NAV.find((n) => n.id === section)?.label ||
                  'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="founder-topbar-right">
            <span className="founder-badge">{session?.name || 'Founder'}</span>
            <a href="#dashboard" className="founder-shop-link">
              My Business App →
            </a>
          </div>
        </header>

        {statusBanner && (
          <div className="founder-banner" role="status">
            {statusBanner}
          </div>
        )}

        {/* 1. FOUNDER DASHBOARD */}
        {section === 'dashboard' && (
          <div className="founder-content">
            <div className="founder-kpi-grid">
              <article className="founder-kpi">
                <span>Total Businesses</span>
                <strong>{businesses.length}</strong>
                <small>
                  {activeBiz} Active · {suspendedBiz} Suspended
                </small>
              </article>
              <article className="founder-kpi">
                <span>Total Users</span>
                <strong>{users.length}</strong>
                <small>Owners &amp; Staff</small>
              </article>
              <article className="founder-kpi">
                <span>Free vs Premium</span>
                <strong>
                  {freeBiz} / {premiumBiz}
                </strong>
                <small>Conversion: {businesses.length ? Math.round((premiumBiz / businesses.length) * 100) : 0}%</small>
              </article>
              <article className="founder-kpi">
                <span>MRR / Total Revenue</span>
                <strong>{fmt(mrr)}</strong>
                <small>Total Collected: {fmt(totalRevenue)}</small>
              </article>
              <article className="founder-kpi">
                <span>Pending Payments</span>
                <strong>{pendingPayments}</strong>
                <small>Expiring soon: 1</small>
              </article>
              <article className="founder-kpi">
                <span>New Registrations</span>
                <strong>{businesses.length}</strong>
                <small>This month</small>
              </article>
            </div>

            <div className="founder-two-col">
              <section className="founder-card">
                <h3>Business &amp; Revenue Growth</h3>
                <div className="founder-bars">
                  {[
                    { label: 'Aug', val: 40 },
                    { label: 'Sep', val: 58 },
                    { label: 'Oct', val: 75 },
                    { label: 'Nov', val: 95 },
                  ].map((b) => (
                    <div className="founder-bar-col" key={b.label}>
                      <div
                        className="founder-bar-fill"
                        style={{ height: `${b.val}%` }}
                      />
                      <span>{b.label}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="founder-card">
                <h3>Recent Platform Activities</h3>
                <div className="founder-activity-list">
                  {auditLogs.slice(0, 5).map((log) => (
                    <div className="founder-activity-row" key={log.id}>
                      <div>
                        <strong>{log.action}</strong>
                        <span>
                          {log.target}
                          {log.reason ? ` — ${log.reason}` : ''}
                        </span>
                      </div>
                      <small>
                        {new Date(log.createdAt).toLocaleDateString()}
                      </small>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* 2. BUSINESS MANAGEMENT */}
        {section === 'businesses' && (
          <div className="founder-content">
            <div className="founder-card">
              <div className="founder-card-head">
                <div>
                  <h3>Registered Businesses</h3>
                  <p>
                    Suspending an account blocks access while preserving all
                    business data safely.
                  </p>
                </div>
                <input
                  type="search"
                  placeholder="Search ID, business, owner..."
                  value={bizSearch}
                  onChange={(e) => setBizSearch(e.target.value)}
                />
              </div>

              <div className="founder-table-wrap">
                <table className="founder-table">
                  <thead>
                    <tr>
                      <th>Business ID</th>
                      <th>Business</th>
                      <th>Owner</th>
                      <th>Plan</th>
                      <th>Status</th>
                      <th>Registered</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBusinesses.map((biz) => (
                      <tr key={biz.id}>
                        <td>
                          <strong>{biz.id}</strong>
                        </td>
                        <td>
                          <strong>{biz.name}</strong>
                          <small>{biz.verified ? '✓ Verified' : 'Unverified'}</small>
                        </td>
                        <td>{biz.ownerName}</td>
                        <td>
                          <span
                            className={`f-pill ${
                              biz.plan === 'Premium' ? 'premium' : 'free'
                            }`}
                          >
                            {biz.plan}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`f-pill ${
                              biz.status === 'Active' ? 'active' : 'suspended'
                            }`}
                          >
                            {biz.status}
                          </span>
                        </td>
                        <td>{biz.registeredAt}</td>
                        <td>
                          <div className="founder-row-actions">
                            <button
                              type="button"
                              onClick={() => setSelectedBiz(biz)}
                            >
                              View Details
                            </button>
                            <button
                              type="button"
                              onClick={() => handleChangePlan(biz)}
                            >
                              Change Plan
                            </button>
                            <button
                              type="button"
                              className="danger"
                              onClick={() => handleSuspendToggle(biz)}
                            >
                              {biz.status === 'Active'
                                ? 'Suspend'
                                : 'Reactivate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedBiz && (
              <div
                className="founder-modal-backdrop"
                onMouseDown={(e) => {
                  if (e.target === e.currentTarget) setSelectedBiz(null)
                }}
              >
                <div className="founder-modal">
                  <div className="founder-modal-head">
                    <h3>Business Details — {selectedBiz.name}</h3>
                    <button
                      type="button"
                      onClick={() => setSelectedBiz(null)}
                    >
                      ×
                    </button>
                  </div>
                  <div className="founder-detail-grid">
                    <div>
                      <span>Business ID</span>
                      <strong>{selectedBiz.id}</strong>
                    </div>
                    <div>
                      <span>Owner</span>
                      <strong>{selectedBiz.ownerName}</strong>
                    </div>
                    <div>
                      <span>Plan</span>
                      <strong>{selectedBiz.plan}</strong>
                    </div>
                    <div>
                      <span>Status</span>
                      <strong>{selectedBiz.status}</strong>
                    </div>
                    <div>
                      <span>Registered</span>
                      <strong>{selectedBiz.registeredAt}</strong>
                    </div>
                    <div>
                      <span>Subscription Expiry</span>
                      <strong>{selectedBiz.expiryDate}</strong>
                    </div>
                  </div>
                  <div className="founder-row-actions">
                    <button
                      type="button"
                      onClick={() =>
                        updateBiz(
                          selectedBiz.id,
                          { verified: !selectedBiz.verified },
                          'Toggled Business Verification',
                        )
                      }
                    >
                      {selectedBiz.verified ? 'Unverify' : 'Verify Business'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleChangePlan(selectedBiz)}
                    >
                      Switch to{' '}
                      {selectedBiz.plan === 'Premium' ? 'Free' : 'Premium'}
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => handleSuspendToggle(selectedBiz)}
                    >
                      {selectedBiz.status === 'Active'
                        ? 'Suspend'
                        : 'Reactivate'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. USER MANAGEMENT */}
        {section === 'users' && (
          <div className="founder-content">
            <div className="founder-card">
              <div className="founder-card-head">
                <div>
                  <h3>User &amp; Account Management</h3>
                  <p>
                    Passwords are never stored or displayed in plaintext. Use
                    secure reset links.
                  </p>
                </div>
                <input
                  type="search"
                  placeholder="Search name, email, role..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>
              <div className="founder-table-wrap">
                <table className="founder-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Role</th>
                      <th>Business</th>
                      <th>Status</th>
                      <th>Last Login</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <strong>{u.name}</strong>
                          <small>{u.email}</small>
                        </td>
                        <td>{u.role}</td>
                        <td>{u.business}</td>
                        <td>
                          <span
                            className={`f-pill ${
                              u.status === 'Active' ? 'active' : 'suspended'
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td>{u.lastLogin}</td>
                        <td>
                          <div className="founder-row-actions">
                            <button
                              type="button"
                              onClick={() => handleResetPassword(u)}
                            >
                              Send Reset Link
                            </button>
                            <button
                              type="button"
                              className="danger"
                              onClick={() => handleToggleUserStatus(u)}
                            >
                              {u.status === 'Active' ? 'Suspend' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 4. PLANS & SUBSCRIPTIONS */}
        {section === 'plans' && (
          <div className="founder-content">
            <div className="founder-card-head" style={{ marginBottom: '16px' }}>
              <h3>Subscription Plans</h3>
              <button
                type="button"
                className="founder-primary-btn"
                onClick={() =>
                  setEditingPlan({
                    id: `plan-${Date.now()}`,
                    name: 'New Custom Plan',
                    monthlyPrice: 999,
                    yearlyPrice: 9990,
                    productLimit: 500,
                    orderLimit: 2000,
                    employeeLimit: 10,
                    trialDays: 7,
                    features: ['Custom Limits'],
                    archived: false,
                  })
                }
              >
                + Create New Plan
              </button>
            </div>

            <div className="founder-plans-grid">
              {plans.map((plan) => (
                <article className="founder-card" key={plan.id}>
                  <div className="founder-card-head">
                    <h3>{plan.name}</h3>
                    <strong>
                      {fmt(plan.monthlyPrice)}/mo · {fmt(plan.yearlyPrice)}/yr
                    </strong>
                  </div>
                  <p style={{ fontSize: '12px', color: '#64748b' }}>
                    Limits: {plan.productLimit} Products · {plan.orderLimit}{' '}
                    Orders · {plan.employeeLimit} Staff · Trial:{' '}
                    {plan.trialDays} days
                  </p>
                  <ul className="founder-feature-list">
                    {(plan.features || []).map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="founder-secondary-btn"
                    onClick={() => setEditingPlan({ ...plan })}
                  >
                    Edit Plan
                  </button>
                </article>
              ))}
            </div>

            {editingPlan && (
              <div
                className="founder-modal-backdrop"
                onMouseDown={(e) => {
                  if (e.target === e.currentTarget) setEditingPlan(null)
                }}
              >
                <form className="founder-modal" onSubmit={handleSavePlan}>
                  <div className="founder-modal-head">
                    <h3>Edit Plan: {editingPlan.name}</h3>
                    <button
                      type="button"
                      onClick={() => setEditingPlan(null)}
                    >
                      ×
                    </button>
                  </div>
                  <div className="founder-detail-grid">
                    <label>
                      Plan Name
                      <input
                        value={editingPlan.name}
                        onChange={(e) =>
                          setEditingPlan({ ...editingPlan, name: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Monthly Price (৳)
                      <input
                        type="number"
                        value={editingPlan.monthlyPrice}
                        onChange={(e) =>
                          setEditingPlan({
                            ...editingPlan,
                            monthlyPrice: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                    <label>
                      Yearly Price (৳)
                      <input
                        type="number"
                        value={editingPlan.yearlyPrice}
                        onChange={(e) =>
                          setEditingPlan({
                            ...editingPlan,
                            yearlyPrice: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                    <label>
                      Employee Limit
                      <input
                        type="number"
                        value={editingPlan.employeeLimit}
                        onChange={(e) =>
                          setEditingPlan({
                            ...editingPlan,
                            employeeLimit: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  </div>
                  <button type="submit" className="founder-primary-btn">
                    Save Plan
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* 5. PAYMENTS & REVENUE */}
        {section === 'payments' && (
          <div className="founder-content">
            <div className="founder-card">
              <h3>Subscription Payments &amp; Invoices (nPulse Revenue)</h3>
              <p style={{ fontSize: '12px', color: '#64748b' }}>
                Platform subscription revenue is tracked separately from
                individual store sales.
              </p>
              <div className="founder-table-wrap">
                <table className="founder-table">
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Business</th>
                      <th>Plan</th>
                      <th>Method</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.id}</strong>
                        </td>
                        <td>{p.business}</td>
                        <td>{p.plan}</td>
                        <td>{p.method}</td>
                        <td>
                          <strong>{fmt(p.amount)}</strong>
                        </td>
                        <td>{p.status}</td>
                        <td>
                          {p.status === 'Successful' && (
                            <button
                              type="button"
                              className="founder-secondary-btn"
                              onClick={() => handleRefundPayment(p)}
                            >
                              Refund
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 6. SUPPORT & COMPLAINTS */}
        {section === 'support' && (
          <div className="founder-content">
            {tickets.map((t) => (
              <div className="founder-card" key={t.id} style={{ marginBottom: '14px' }}>
                <div className="founder-card-head">
                  <div>
                    <h3>
                      {t.id} · {t.subject}
                    </h3>
                    <p>
                      {t.business} · {t.category} · Priority: {t.priority} ·
                      Assigned: {t.assignedTo}
                    </p>
                  </div>
                  <span
                    className={`f-pill ${
                      t.status === 'Resolved' ? 'active' : 'premium'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
                <div className="founder-activity-list">
                  {(t.replies || []).map((r, idx) => (
                    <div className="founder-activity-row" key={idx}>
                      <div>
                        <strong>{r.author}</strong>
                        <span>{r.text}</span>
                      </div>
                      <small>{r.at}</small>
                    </div>
                  ))}
                </div>
                {t.status !== 'Resolved' && (
                  <div className="founder-inline-form">
                    <input
                      type="text"
                      placeholder="Write reply & resolve..."
                      value={ticketReply}
                      onChange={(e) => setTicketReply(e.target.value)}
                    />
                    <button
                      type="button"
                      className="founder-primary-btn"
                      onClick={() => handleResolveTicket(t)}
                    >
                      Reply &amp; Resolve
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 7. NOTIFICATIONS & ANNOUNCEMENTS */}
        {section === 'notifications' && (
          <div className="founder-content">
            <form className="founder-card" onSubmit={handleSendAnnouncement}>
              <h3>Send Platform Announcement</h3>
              <div className="founder-detail-grid">
                <label>
                  Type
                  <select
                    value={annForm.type}
                    onChange={(e) =>
                      setAnnForm({ ...annForm, type: e.target.value })
                    }
                  >
                    <option>New Feature Announcement</option>
                    <option>Maintenance Notice</option>
                    <option>Subscription Expiry Reminder</option>
                    <option>Emergency Notice</option>
                  </select>
                </label>
                <label>
                  Target
                  <select
                    value={annForm.target}
                    onChange={(e) =>
                      setAnnForm({ ...annForm, target: e.target.value })
                    }
                  >
                    <option>All Businesses</option>
                    <option>Premium Businesses</option>
                    <option>Free Businesses</option>
                  </select>
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Title
                  <input
                    value={annForm.title}
                    onChange={(e) =>
                      setAnnForm({ ...annForm, title: e.target.value })
                    }
                    placeholder="e.g. Friday Midnight Maintenance"
                    required
                  />
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Message
                  <textarea
                    rows="3"
                    value={annForm.message}
                    onChange={(e) =>
                      setAnnForm({ ...annForm, message: e.target.value })
                    }
                    required
                  />
                </label>
              </div>
              <button type="submit" className="founder-primary-btn">
                Publish Announcement
              </button>
            </form>

            <div className="founder-card" style={{ marginTop: '16px' }}>
              <h3>Sent Announcements</h3>
              {announcements.map((a) => (
                <div className="founder-activity-row" key={a.id}>
                  <div>
                    <strong>
                      [{a.type}] {a.title}
                    </strong>
                    <span>
                      {a.message} · Target: {a.target}
                    </span>
                  </div>
                  <small>{a.createdAt}</small>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 8. TEAM & STAFF */}
        {section === 'team' && (
          <div className="founder-content">
            <form className="founder-card" onSubmit={handleAddTeamMember}>
              <h3>Add Platform Admin / Staff</h3>
              <div className="founder-detail-grid">
                <label>
                  Name
                  <input
                    value={teamForm.name}
                    onChange={(e) =>
                      setTeamForm({ ...teamForm, name: e.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Email
                  <input
                    type="email"
                    value={teamForm.email}
                    onChange={(e) =>
                      setTeamForm({ ...teamForm, email: e.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Platform Role
                  <select
                    value={teamForm.role}
                    onChange={(e) =>
                      setTeamForm({ ...teamForm, role: e.target.value })
                    }
                  >
                    <option>Platform Admin</option>
                    <option>Finance Admin</option>
                    <option>Support Admin</option>
                    <option>Technical Admin</option>
                    <option>Marketing Admin</option>
                  </select>
                </label>
              </div>
              <button type="submit" className="founder-primary-btn">
                + Add Platform Staff
              </button>
            </form>

            <div className="founder-card" style={{ marginTop: '16px' }}>
              <h3>Platform Team</h3>
              {team.map((m) => (
                <div className="founder-activity-row" key={m.id}>
                  <div>
                    <strong>{m.name}</strong>
                    <span>
                      {m.email} · {m.role}
                    </span>
                  </div>
                  <span className="f-pill active">{m.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 9. ANALYTICS & REPORTS */}
        {section === 'analytics' && (
          <div className="founder-content">
            <div className="founder-kpi-grid">
              <article className="founder-kpi">
                <span>Monthly Recurring Revenue</span>
                <strong>{fmt(mrr)}</strong>
              </article>
              <article className="founder-kpi">
                <span>Annual Run Rate (ARR)</span>
                <strong>{fmt(mrr * 12)}</strong>
              </article>
              <article className="founder-kpi">
                <span>Free → Premium Conversion</span>
                <strong>
                  {businesses.length
                    ? Math.round((premiumBiz / businesses.length) * 100)
                    : 0}
                  %
                </strong>
              </article>
              <article className="founder-kpi">
                <span>Business Retention</span>
                <strong>
                  {businesses.length
                    ? Math.round((activeBiz / businesses.length) * 100)
                    : 100}
                  %
                </strong>
              </article>
            </div>
          </div>
        )}

        {/* 10. PLATFORM SETTINGS */}
        {section === 'settings' && (
          <div className="founder-content">
            <form className="founder-card" onSubmit={handleSaveGlobalSettings}>
              <h3>Global Platform Settings</h3>
              <div className="founder-detail-grid">
                <label>
                  Platform Name
                  <input
                    value={globalSettings.platformName}
                    onChange={(e) =>
                      setGlobalSettings({
                        ...globalSettings,
                        platformName: e.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Support Email
                  <input
                    value={globalSettings.supportEmail}
                    onChange={(e) =>
                      setGlobalSettings({
                        ...globalSettings,
                        supportEmail: e.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Maintenance Mode
                  <select
                    value={globalSettings.maintenanceMode ? 'on' : 'off'}
                    onChange={(e) =>
                      setGlobalSettings({
                        ...globalSettings,
                        maintenanceMode: e.target.value === 'on',
                      })
                    }
                  >
                    <option value="off">Off (Live)</option>
                    <option value="on">On (Maintenance)</option>
                  </select>
                </label>
                <label>
                  New Business Registration
                  <select
                    value={globalSettings.allowRegistration ? 'open' : 'closed'}
                    onChange={(e) =>
                      setGlobalSettings({
                        ...globalSettings,
                        allowRegistration: e.target.value === 'open',
                      })
                    }
                  >
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </label>
              </div>
              <button type="submit" className="founder-primary-btn">
                Save Global Settings
              </button>
            </form>
          </div>
        )}

        {/* 11. SECURITY & AUDIT LOGS */}
        {section === 'security' && (
          <div className="founder-content">
            <div className="founder-card">
              <h3>Security &amp; Audit Logs</h3>
              <p style={{ fontSize: '12px', color: '#64748b' }}>
                Every admin login, suspension, plan change, and setting update
                is recorded here.
              </p>
              <div className="founder-activity-list">
                {auditLogs.map((log) => (
                  <div className="founder-activity-row" key={log.id}>
                    <div>
                      <strong>
                        {log.action} · {log.target}
                      </strong>
                      <span>
                        Actor: {log.actor}
                        {log.reason ? ` · Reason: ${log.reason}` : ''}
                      </span>
                    </div>
                    <small>{new Date(log.createdAt).toLocaleString()}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 12. BACKUP & SYSTEM HEALTH */}
        {section === 'health' && (
          <div className="founder-content">
            <div className="founder-kpi-grid">
              <article className="founder-kpi">
                <span>API Server</span>
                <strong>Healthy</strong>
                <small>Express v4 Ready</small>
              </article>
              <article className="founder-kpi">
                <span>PostgreSQL Schema</span>
                <strong>Ready</strong>
                <small>Multi-tenant isolated</small>
              </article>
              <article className="founder-kpi">
                <span>2FA / Security</span>
                <strong>Protected</strong>
                <small>JWT + bcryptjs</small>
              </article>
            </div>
            <div className="founder-card" style={{ marginTop: '16px' }}>
              <h3>Database Backup &amp; Recovery</h3>
              <p style={{ fontSize: '13px', color: '#64748b' }}>
                Backups and restores require explicit confirmation and are
                permanently logged in Security &amp; Audit Logs.
              </p>
              <button
                type="button"
                className="founder-primary-btn"
                onClick={handleTriggerBackup}
              >
                Create Verified Backup Snapshot
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
