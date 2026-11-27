
import { useEffect, useState } from 'react'
import './RecentOrders.css'

const ORDERS_KEY = 'npulse-orders'

const sampleOrders = [
  { id: 'NP-1001', customer: 'Rahim Ahmed', date: '22 Oct 2026', amount: 4850, items: 3, status: 'Completed' },
  { id: 'NP-1002', customer: 'Nusrat Jahan', date: '22 Oct 2026', amount: 2750, items: 2, status: 'Processing' },
  { id: 'NP-1003', customer: 'Sakib Hasan', date: '21 Oct 2026', amount: 8200, items: 5, status: 'Pending' },
  { id: 'NP-1004', customer: 'Ayesha Rahman', date: '21 Oct 2026', amount: 1450, items: 1, status: 'Cancelled' },
  { id: 'NP-1005', customer: 'Tanvir Hossain', date: '20 Oct 2026', amount: 6300, items: 4, status: 'Completed' },
]

function readOrders() {
  try {
    const saved = localStorage.getItem(ORDERS_KEY)
    return saved ? JSON.parse(saved) : sampleOrders
  } catch {
    return sampleOrders
  }
}

function formatCurrency(amount) {
  return `৳${Number(amount || 0).toLocaleString('en-BD')}`
}

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
}

function getStatusClass(status = 'Pending') {
  return status
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function RecentOrders() {
  const [orders, setOrders] = useState(readOrders)

  useEffect(() => {
    function refreshOrders() {
      setOrders(readOrders())
    }

    // Update when the Orders page saves new orders in this tab.
    window.addEventListener('focus', refreshOrders)
    window.addEventListener('storage', refreshOrders)
    window.addEventListener('npulse-orders-updated', refreshOrders)

    return () => {
      window.removeEventListener('focus', refreshOrders)
      window.removeEventListener('storage', refreshOrders)
      window.removeEventListener('npulse-orders-updated', refreshOrders)
    }
  }, [])

  const recentOrders = [...orders]
    .sort((a, b) => {
      const aNumber = Number(String(a.id || '').replace('NP-', '')) || 0
      const bNumber = Number(String(b.id || '').replace('NP-', '')) || 0
      return bNumber - aNumber
    })
    .slice(0, 5)

  function viewAllOrders() {
    window.location.hash = '#orders'
  }

  return (
    <section className="recent-orders-card">
      <div className="recent-orders-header">
        <div>
          <span className="recent-orders-eyebrow">ORDER MANAGEMENT</span>
          <h2>Recent Orders</h2>
          <p>Keep track of your latest customer orders.</p>
        </div>

        <button
          className="recent-orders-view-all"
          type="button"
          onClick={viewAllOrders}
        >
          View all orders <span aria-hidden="true">→</span>
        </button>
      </div>

      {recentOrders.length > 0 ? (
        <>
          <div className="recent-orders-table-wrap">
            <table className="recent-orders-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong className="recent-order-id">
                        #{order.id}
                      </strong>
                    </td>

                    <td>
                      <div className="recent-order-customer">
                        <span className="recent-order-avatar">
                          {getInitials(order.customer)}
                        </span>

                        <span className="recent-order-customer-info">
                          <strong>{order.customer}</strong>
                          <small>
                            {order.items || 1}{' '}
                            {(order.items || 1) === 1 ? 'item' : 'items'}
                          </small>
                        </span>
                      </div>
                    </td>

                    <td>{order.date || '—'}</td>

                    <td>
                      <strong className="recent-order-amount">
                        {formatCurrency(order.amount)}
                      </strong>
                    </td>

                    <td>
                      <span
                        className={`recent-order-status status-${getStatusClass(
                          order.status,
                        )}`}
                      >
                        <span className="recent-order-status-dot" />
                        {order.status || 'Pending'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="recent-orders-footer">
            <span>
              Showing <strong>{recentOrders.length}</strong> recent orders
            </span>

            <button type="button" onClick={viewAllOrders}>
              Manage orders <span aria-hidden="true">→</span>
            </button>
          </div>
        </>
      ) : (
        <div className="recent-orders-empty">
          <strong>No orders yet</strong>
          <p>Create your first order to see it here.</p>
          <button type="button" onClick={viewAllOrders}>
            Go to Orders
          </button>
        </div>
      )}
    </section>
  )
}

export default RecentOrders
