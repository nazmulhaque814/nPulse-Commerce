
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useBusiness } from '../contexts/BusinessContext'
import { getProducts } from '../features/products/productStorage'
import { getBatches } from '../features/inventory/batchStorage'
import AuthModal from '../features/auth/AuthModal'
import './Header.css'

function readOrders() {
  try {
    const parsed = JSON.parse(localStorage.getItem('npulse-orders') || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function Header({ title, breadcrumb }) {
  const { businessId, role, setRole, isAuthenticated, authUser } =
    useBusiness()
  const [notifOpen, setNotifOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const refresh = useCallback(() => setNowMs(Date.now()), [])

  useEffect(() => {
    window.addEventListener('npulse-orders-updated', refresh)
    window.addEventListener('npulse-products-updated', refresh)
    window.addEventListener('npulse-batches-updated', refresh)

    return () => {
      window.removeEventListener('npulse-orders-updated', refresh)
      window.removeEventListener('npulse-products-updated', refresh)
      window.removeEventListener('npulse-batches-updated', refresh)
    }
  }, [refresh])

  const notifications = useMemo(() => {
    const items = []
    const orders = readOrders()
    const products = getProducts(businessId)
    const batches = getBatches(businessId)

    for (const order of orders) {
      if (
        order.deadline &&
        order.status !== 'Completed' &&
        order.status !== 'Cancelled' &&
        new Date(order.deadline).getTime() < nowMs
      ) {
        items.push({
          id: `late-${order.id}`,
          type: 'late',
          title: `Late Order #${order.id}`,
          detail: `${order.customer} · Deadline passed`,
          href: '#orders',
        })
      }

      if (
        order.priority === 'Urgent' &&
        order.status !== 'Completed' &&
        order.status !== 'Cancelled'
      ) {
        items.push({
          id: `urgent-${order.id}`,
          type: 'urgent',
          title: `Urgent Order #${order.id}`,
          detail: `${order.product} · Status: ${order.status}`,
          href: '#orders',
        })
      }

      for (const issue of order.issues || []) {
        if (issue.status === 'Open') {
          items.push({
            id: `issue-${issue.id}`,
            type: 'issue',
            title: `${issue.type} on #${order.id}`,
            detail: issue.details,
            href: '#orders',
          })
        }
      }

      for (const note of (order.notes || []).slice(0, 1)) {
        if (note.mentionedStaff) {
          items.push({
            id: `note-${note.id}`,
            type: 'mention',
            title: `@${note.mentionedStaff} mentioned on #${order.id}`,
            detail: note.message,
            href: '#orders',
          })
        }
      }
    }

    for (const product of products) {
      if (product.status !== 'Active') continue
      const qty = batches
        .filter((b) => b.productId === product.id)
        .reduce((sum, b) => sum + Number(b.remainingQty || 0), 0)
      const threshold = Number(product.lowStockAlertQty ?? 20)

      if (qty === 0) {
        items.push({
          id: `oos-${product.id}`,
          type: 'stock',
          title: `Out of Stock: ${product.name}`,
          detail: `SKU: ${product.sku}`,
          href: '#inventory',
        })
      } else if (qty <= threshold) {
        items.push({
          id: `low-${product.id}`,
          type: 'stock',
          title: `Low Stock: ${product.name}`,
          detail: `${qty} ${product.unit} remaining`,
          href: '#inventory',
        })
      }
    }

    return items.slice(0, 15)
  }, [businessId, nowMs])

  const roleMeta =
    role === 'moderator'
      ? { code: 'MO', label: 'Moderator' }
      : { code: 'BO', label: 'Business Owner' }

  function toggleRole() {
    if (isAuthenticated) {
      setAuthOpen(true)
      return
    }
    setRole(role === 'owner' ? 'moderator' : 'owner')
  }

  return (
    <header className="app-header">
      <div className="header-title">
        <p className="header-breadcrumb">
          {breadcrumb || 'Workspace / Overview'}
        </p>

        <h1>{title || 'Dashboard'}</h1>
      </div>

      <div className="header-actions">
        <div className="header-notif-wrap">
          <button
            className="header-notification"
            type="button"
            aria-label="Notifications"
            onClick={() => setNotifOpen((prev) => !prev)}
          >
            🔔
            {notifications.length > 0 && (
              <span className="notif-count">{notifications.length}</span>
            )}
          </button>

          {notifOpen && (
            <div className="header-notif-popover" role="region" aria-label="Notifications">
              <div className="notif-popover-head">
                <strong>Notifications ({notifications.length})</strong>
                <button type="button" onClick={() => setNotifOpen(false)}>
                  ×
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="notif-empty">All caught up! No urgent alerts.</p>
              ) : (
                <div className="notif-list">
                  {notifications.map((item) => (
                    <a
                      key={item.id}
                      href={item.href}
                      className={`notif-item type-${item.type}`}
                      onClick={() => setNotifOpen(false)}
                    >
                      <strong>{item.title}</strong>
                      <span>{item.detail}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <button
          className="header-profile"
          type="button"
          onClick={() => {
            if (isAuthenticated) {
              setAuthOpen(true)
            } else {
              window.location.hash = '#login'
            }
          }}
          title="Sign In / Register Business Account"
        >
          <span className="profile-name">
            {isAuthenticated ? 'Cloud ●' : 'Sign In'}
          </span>
        </button>

        <button
          className="header-profile"
          type="button"
          onClick={toggleRole}
          title={
            isAuthenticated
              ? 'Manage connected account'
              : 'Click to cycle Business Owner / Moderator / Platform Admin'
          }
        >
          <span className="profile-avatar">{roleMeta.code}</span>

          <span className="profile-name">
            {isAuthenticated && authUser?.name
              ? authUser.name
              : roleMeta.label}
          </span>

          <span className="profile-arrow">⇄</span>
        </button>
      </div>

      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
    </header>
  )
}

export default Header
