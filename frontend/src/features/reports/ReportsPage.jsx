import { useCallback, useEffect, useMemo, useState } from 'react'
import { useBusiness } from '../../contexts/BusinessContext'
import { getProducts } from '../products/productStorage'
import { getBatches } from '../inventory/batchStorage'
import { getEmployees } from '../employees/employeeStorage'
import { getExpenses } from '../finance/expenses/expenseStorage'
import './ReportsPage.css'

const ORDERS_KEY = 'npulse-orders'
const INCOME_KEY = 'npulse-income'

function readArray(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function formatCurrency(value) {
  return `৳${Number(value || 0).toLocaleString('en-BD', {
    maximumFractionDigits: 2,
  })}`
}

function isWithinPeriod(dateStr, period) {
  if (period === 'all') return true
  if (!dateStr) return true

  const parsed = new Date(dateStr)
  if (Number.isNaN(parsed.getTime())) return true

  const now = new Date()
  if (period === 'daily') {
    return parsed.toDateString() === now.toDateString()
  }
  if (period === 'monthly') {
    return (
      parsed.getMonth() === now.getMonth() &&
      parsed.getFullYear() === now.getFullYear()
    )
  }
  if (period === 'annual') {
    return parsed.getFullYear() === now.getFullYear()
  }
  return true
}

export default function ReportsPage() {
  const { businessId, canViewPurchaseCost } = useBusiness()

  const [period, setPeriod] = useState('all')
  const [orders, setOrders] = useState(() => readArray(ORDERS_KEY))
  const [extraIncome, setExtraIncome] = useState(() => readArray(INCOME_KEY))
  const [expenses, setExpenses] = useState(getExpenses)
  const [products, setProducts] = useState(() => getProducts(businessId))
  const [batches, setBatches] = useState(() => getBatches(businessId))
  const [employees, setEmployees] = useState(() => getEmployees(businessId))

  const refresh = useCallback(() => {
    setOrders(readArray(ORDERS_KEY))
    setExtraIncome(readArray(INCOME_KEY))
    setExpenses(getExpenses())
    setProducts(getProducts(businessId))
    setBatches(getBatches(businessId))
    setEmployees(getEmployees(businessId))
  }, [businessId])

  useEffect(() => {
    window.addEventListener('npulse-orders-updated', refresh)
    window.addEventListener('npulse-income-updated', refresh)
    window.addEventListener('npulse-expenses-updated', refresh)
    window.addEventListener('npulse-products-updated', refresh)
    window.addEventListener('npulse-batches-updated', refresh)
    window.addEventListener('npulse-employees-updated', refresh)

    return () => {
      window.removeEventListener('npulse-orders-updated', refresh)
      window.removeEventListener('npulse-income-updated', refresh)
      window.removeEventListener('npulse-expenses-updated', refresh)
      window.removeEventListener('npulse-products-updated', refresh)
      window.removeEventListener('npulse-batches-updated', refresh)
      window.removeEventListener('npulse-employees-updated', refresh)
    }
  }, [refresh])

  const filteredOrders = useMemo(
    () => orders.filter((o) => isWithinPeriod(o.date, period)),
    [orders, period],
  )

  const filteredIncome = useMemo(
    () => extraIncome.filter((i) => isWithinPeriod(i.date, period)),
    [extraIncome, period],
  )

  const filteredExpenses = useMemo(
    () => expenses.filter((e) => isWithinPeriod(e.date, period)),
    [expenses, period],
  )

  const completedOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === 'Completed'),
    [filteredOrders],
  )
  const totalSales = completedOrders.reduce(
    (sum, o) => sum + Number(o.amount || 0),
    0,
  )
  const otherIncomeTotal = filteredIncome.reduce(
    (sum, i) => sum + Number(i.amount || 0),
    0,
  )
  const totalCOGS = completedOrders.reduce((sum, o) => {
    const cost = Number(o.unitCostSnapshot ?? o.costPrice)
    if (!Number.isFinite(cost) || cost < 0) return sum
    return sum + cost * Number(o.items || o.quantity || 1)
  }, 0)
  const totalOpsExpense = filteredExpenses.reduce(
    (sum, e) => sum + Number(e.amount || 0),
    0,
  )
  const netProfit = totalSales + otherIncomeTotal - (totalCOGS + totalOpsExpense)

  // Order status breakdown
  const statusCounts = useMemo(() => {
    const counts = {
      Pending: 0,
      Processing: 0,
      'Submitted to Courier': 0,
      Completed: 0,
      Cancelled: 0,
    }
    for (const order of filteredOrders) {
      if (Object.hasOwn(counts, order.status)) {
        counts[order.status] += 1
      }
    }
    return counts
  }, [filteredOrders])

  // Inventory valuation
  const inventoryStats = useMemo(() => {
    let totalUnits = 0
    let retailValue = 0
    let costValue = 0

    for (const batch of batches) {
      const rem = Number(batch.remainingQty || 0)
      const product = products.find((p) => p.id === batch.productId)
      const sellingPrice = Number(product?.sellingPrice || 0)

      totalUnits += rem
      retailValue += rem * sellingPrice
      costValue += rem * Number(batch.unitCost || 0)
    }

    return { totalUnits, retailValue, costValue }
  }, [batches, products])

  // Top products by completed sales
  const topProducts = useMemo(() => {
    const map = new Map()
    for (const order of completedOrders) {
      const name = order.product || 'Unknown'
      const current = map.get(name) || { name, qty: 0, revenue: 0 }
      current.qty += Number(order.items || 1)
      current.revenue += Number(order.amount || 0)
      map.set(name, current)
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6)
  }, [completedOrders])

  // Employee & Moderator performance analytics
  const staffPerformance = useMemo(() => {
    const map = new Map()

    for (const emp of employees) {
      map.set(emp.name, {
        name: emp.name,
        role: emp.role,
        ordersHandled: 0,
        completedCount: 0,
        onTimeCount: 0,
        deadlineTotal: 0,
        mistakesCount: 0,
      })
    }

    const ensureEntry = (name, defaultRole) => {
      if (!name) return null
      if (!map.has(name)) {
        map.set(name, {
          name,
          role: defaultRole,
          ordersHandled: 0,
          completedCount: 0,
          onTimeCount: 0,
          deadlineTotal: 0,
          mistakesCount: 0,
        })
      }
      return map.get(name)
    }

    for (const order of filteredOrders) {
      const mod = ensureEntry(order.moderatorName, 'Moderator')
      const packer = ensureEntry(order.packingStaffName, 'Packing Staff')

      const actors = new Set([mod, packer].filter(Boolean))
      for (const actor of actors) {
        actor.ordersHandled += 1
        if (order.status === 'Completed') {
          actor.completedCount += 1
        }
        if (order.deadline) {
          actor.deadlineTotal += 1
          const deadlineMs = new Date(order.deadline).getTime()
          const doneMs = order.packedAt
            ? new Date(order.packedAt).getTime()
            : order.status === 'Completed'
              ? deadlineMs
              : Infinity
          if (doneMs <= deadlineMs) {
            actor.onTimeCount += 1
          }
        }
      }

      for (const issue of order.issues || []) {
        if (issue.responsibleStaff && issue.responsibleStaff !== 'Unassigned') {
          const target = ensureEntry(issue.responsibleStaff, 'Staff')
          if (target) target.mistakesCount += 1
        }
      }
    }

    return Array.from(map.values())
      .map((item) => {
        const accuracy =
          item.ordersHandled > 0
            ? Math.max(
                0,
                Math.round(
                  ((item.ordersHandled - item.mistakesCount) /
                    item.ordersHandled) *
                    100,
                ),
              )
            : 100
        const onTimeRate =
          item.deadlineTotal > 0
            ? Math.round((item.onTimeCount / item.deadlineTotal) * 100)
            : 100
        const score = item.completedCount * 10 - item.mistakesCount * 5
        return { ...item, accuracy, onTimeRate, score }
      })
      .sort((a, b) => b.score - a.score)
  }, [employees, filteredOrders])

  const bestModerator = staffPerformance.find(
    (s) => s.role === 'Moderator' && s.ordersHandled > 0,
  )
  const bestPacker = staffPerformance.find(
    (s) => s.role === 'Packing Staff' && s.ordersHandled > 0,
  )

  return (
    <section className="reports-page">
      <div className="reports-heading">
        <div>
          <p className="reports-eyebrow">ANALYTICS & INSIGHTS</p>
          <h2>Reports & Analytics</h2>
          <p>
            Review daily, monthly, and annual sales, inventory, and profit
            performance.
          </p>
        </div>

        <div className="reports-controls">
          <div className="reports-period-tabs">
            {[
              { id: 'daily', label: 'Daily' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'annual', label: 'Annual' },
              { id: 'all', label: 'All Time' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={period === tab.id ? 'active' : ''}
                onClick={() => setPeriod(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="reports-print-btn"
            onClick={() => window.print()}
          >
            Print Report
          </button>
        </div>
      </div>

      <div className="reports-summary">
        <article className="reports-summary-card">
          <span>Sales Revenue</span>
          <strong>{formatCurrency(totalSales)}</strong>
          <small>{completedOrders.length} completed orders</small>
        </article>

        <article className="reports-summary-card">
          <span>Other Income</span>
          <strong>{formatCurrency(otherIncomeTotal)}</strong>
          <small>{filteredIncome.length} entries</small>
        </article>

        <article className="reports-summary-card">
          <span>Operating Expenses</span>
          <strong>{formatCurrency(totalOpsExpense)}</strong>
          <small>{filteredExpenses.length} entries</small>
        </article>

        <article className="reports-summary-card">
          <span>Net Profit</span>
          <strong>
            {canViewPurchaseCost ? formatCurrency(netProfit) : 'Owner Only'}
          </strong>
          <small>
            {canViewPurchaseCost
              ? `After ${formatCurrency(totalCOGS)} COGS`
              : 'Hidden for Moderator'}
          </small>
        </article>
      </div>

      <div className="reports-grid">
        <article className="reports-panel">
          <h3>Order Status Breakdown</h3>
          <div className="reports-list">
            {Object.entries(statusCounts).map(([status, count]) => (
              <div className="reports-list-row" key={status}>
                <span>{status}</span>
                <strong>{count} orders</strong>
              </div>
            ))}
          </div>
        </article>

        <article className="reports-panel">
          <h3>Inventory Valuation</h3>
          <div className="reports-list">
            <div className="reports-list-row">
              <span>Active Products</span>
              <strong>
                {products.filter((p) => p.status === 'Active').length}
              </strong>
            </div>
            <div className="reports-list-row">
              <span>Available Stock Units</span>
              <strong>{inventoryStats.totalUnits.toLocaleString()}</strong>
            </div>
            <div className="reports-list-row">
              <span>Estimated Retail Value</span>
              <strong>{formatCurrency(inventoryStats.retailValue)}</strong>
            </div>
            {canViewPurchaseCost && (
              <div className="reports-list-row">
                <span>Stock Purchase Cost Value</span>
                <strong>{formatCurrency(inventoryStats.costValue)}</strong>
              </div>
            )}
          </div>
        </article>
      </div>

      <article className="reports-panel">
        <h3>Top Selling Products (Completed Orders)</h3>
        {topProducts.length === 0 ? (
          <p className="reports-empty">No completed sales in this period.</p>
        ) : (
          <div className="reports-table-wrap">
            <table className="reports-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Units Sold</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((item) => (
                  <tr key={item.name}>
                    <td>
                      <strong>{item.name}</strong>
                    </td>
                    <td>{item.qty}</td>
                    <td>
                      <strong>{formatCurrency(item.revenue)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>

      <article className="reports-panel" style={{ marginTop: '20px' }}>
        <h3>Employee & Moderator Performance</h3>

        <div className="reports-highlights">
          <div className="reports-highlight-card">
            <span>Best Moderator</span>
            <strong>{bestModerator ? bestModerator.name : 'No data yet'}</strong>
            <small>
              {bestModerator
                ? `${bestModerator.ordersHandled} orders · ${bestModerator.accuracy}% accuracy`
                : 'Assign moderators to orders to rank'}
            </small>
          </div>
          <div className="reports-highlight-card">
            <span>Best Packing Staff</span>
            <strong>{bestPacker ? bestPacker.name : 'No data yet'}</strong>
            <small>
              {bestPacker
                ? `${bestPacker.ordersHandled} orders · ${bestPacker.onTimeRate}% on-time`
                : 'Assign packing staff to orders to rank'}
            </small>
          </div>
        </div>

        {staffPerformance.length === 0 ? (
          <p className="reports-empty">
            Add employees and assign them to orders to track accuracy and
            punctuality.
          </p>
        ) : (
          <div className="reports-table-wrap">
            <table className="reports-table">
              <thead>
                <tr>
                  <th>Staff</th>
                  <th>Role</th>
                  <th>Orders</th>
                  <th>Completed</th>
                  <th>On-Time %</th>
                  <th>Mistakes</th>
                  <th>Accuracy %</th>
                </tr>
              </thead>
              <tbody>
                {staffPerformance.map((emp) => (
                  <tr key={emp.name}>
                    <td>
                      <strong>{emp.name}</strong>
                    </td>
                    <td>{emp.role}</td>
                    <td>{emp.ordersHandled}</td>
                    <td>{emp.completedCount}</td>
                    <td>{emp.onTimeRate}%</td>
                    <td>{emp.mistakesCount}</td>
                    <td>
                      <strong>{emp.accuracy}%</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </section>
  )
}
