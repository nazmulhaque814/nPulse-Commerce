import { useCallback, useEffect, useState } from 'react'
import { getExpenses } from '../expenses/expenseStorage'
import './FinancePage.css'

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
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function computeFinanceSummary() {
  const orders = readArray(ORDERS_KEY)
  const extraIncome = readArray(INCOME_KEY)
  const expenses = getExpenses()

  const completedOrders = orders.filter((o) => o.status === 'Completed')
  const orderSales = completedOrders.reduce(
    (sum, o) => sum + Number(o.amount || 0),
    0,
  )

  const otherIncomeTotal = extraIncome.reduce(
    (sum, i) => sum + Number(i.amount || 0),
    0,
  )

  const cogs = completedOrders.reduce((sum, o) => {
    const unitCost = Number(o.unitCostSnapshot ?? o.costPrice)
    if (!Number.isFinite(unitCost) || unitCost < 0) return sum
    const qty = Number(o.items || o.quantity || 1)
    return sum + unitCost * (Number.isFinite(qty) ? qty : 1)
  }, 0)

  const operatingExpenses = expenses.reduce(
    (sum, e) => sum + Number(e.amount || 0),
    0,
  )

  const receivable = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + Number(o.dueAmount || 0), 0)

  const totalIncome = orderSales + otherIncomeTotal
  const totalExpenses = cogs + operatingExpenses
  const netProfit = totalIncome - totalExpenses

  const recentTransactions = [
    ...completedOrders.map((o) => ({
      id: `ord-${o.id}`,
      title: `Order #${o.id} · ${o.customer}`,
      date: o.date || '',
      type: 'income',
      amount: Number(o.amount || 0),
    })),
    ...extraIncome.map((i) => ({
      id: `inc-${i.id}`,
      title: i.source || i.title || 'Income',
      date: i.date || '',
      type: 'income',
      amount: Number(i.amount || 0),
    })),
    ...expenses.map((e) => ({
      id: `exp-${e.id}`,
      title: `${e.title} (${e.category})`,
      date: e.date || '',
      type: 'expense',
      amount: Number(e.amount || 0),
    })),
  ].slice(0, 6)

  return {
    totalIncome,
    totalExpenses,
    netProfit,
    receivable,
    cogs,
    operatingExpenses,
    recentTransactions,
  }
}

const financeSections = [
  {
    title: 'Income',
    description: 'Manage sales and other business income.',
    icon: '↗',
    hash: '#income',
  },
  {
    title: 'Expenses',
    description: 'Track business expenses, salaries, and payments.',
    icon: '↘',
    hash: '#expenses',
  },
  {
    title: 'Accounts Receivable',
    description: 'Track customer dues and collections.',
    icon: '↓',
    hash: '#customers',
  },
  {
    title: 'Salary',
    description: 'Manage employee salaries and payment history.',
    icon: '👤',
    hash: '#employees',
  },
  {
    title: 'Financial Reports',
    description: 'Review daily, monthly and yearly reports.',
    icon: '▤',
    hash: '#reports',
  },
]

function FinancePage() {
  const [summary, setSummary] = useState(computeFinanceSummary)

  const refresh = useCallback(() => {
    setSummary(computeFinanceSummary())
  }, [])

  useEffect(() => {
    window.addEventListener('npulse-orders-updated', refresh)
    window.addEventListener('npulse-income-updated', refresh)
    window.addEventListener('npulse-expenses-updated', refresh)

    return () => {
      window.removeEventListener('npulse-orders-updated', refresh)
      window.removeEventListener('npulse-income-updated', refresh)
      window.removeEventListener('npulse-expenses-updated', refresh)
    }
  }, [refresh])

  const summaryCards = [
    {
      title: 'Total Income',
      amount: formatCurrency(summary.totalIncome),
      description: 'Completed sales + other income',
      icon: '↗',
      color: 'green',
    },
    {
      title: 'Total Expenses',
      amount: formatCurrency(summary.totalExpenses),
      description: `COGS + ${formatCurrency(summary.operatingExpenses)} ops`,
      icon: '↘',
      color: 'red',
    },
    {
      title: 'Net Profit',
      amount: formatCurrency(summary.netProfit),
      description: 'Income minus COGS & expenses',
      icon: '৳',
      color: 'blue',
    },
    {
      title: 'Receivable',
      amount: formatCurrency(summary.receivable),
      description: 'Money customers owe you',
      icon: '↓',
      color: 'orange',
    },
    {
      title: 'COGS',
      amount: formatCurrency(summary.cogs),
      description: 'Cost of goods sold (snapshot)',
      icon: '↑',
      color: 'purple',
    },
  ]

  return (
    <div className="finance-page">
      <div className="finance-page-heading">
        <div>
          <h2>Financial Overview</h2>
          <p>
            Monitor your business income, expenses and financial performance.
          </p>
        </div>

        <div className="finance-currency">
          <span>Currency</span>
          <strong>৳ BDT</strong>
        </div>
      </div>

      <section className="finance-summary-grid">
        {summaryCards.map((card) => (
          <article className="finance-summary-card" key={card.title}>
            <div className="finance-card-top">
              <span>{card.title}</span>
              <div className={`finance-card-icon ${card.color}`}>
                {card.icon}
              </div>
            </div>

            <h3>{card.amount}</h3>
            <p>{card.description}</p>
          </article>
        ))}
      </section>

      <section className="finance-content-grid">
        <article className="finance-panel performance-panel">
          <div className="finance-panel-heading">
            <div>
              <h3>Profit & Loss Breakdown</h3>
              <p>Summary of revenue, COGS, and operating expenses.</p>
            </div>

            <span className="finance-period-label">Live</span>
          </div>

          <div style={{ display: 'grid', gap: '12px', marginTop: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
              <span>Total Revenue (Sales + Income)</span>
              <strong>{formatCurrency(summary.totalIncome)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
              <span>Cost of Goods Sold (COGS)</span>
              <strong>− {formatCurrency(summary.cogs)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
              <span>Operating & Employee Expenses</span>
              <strong>− {formatCurrency(summary.operatingExpenses)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', fontSize: '16px' }}>
              <strong>Net Profit</strong>
              <strong style={{ color: summary.netProfit >= 0 ? '#15803d' : '#dc2626' }}>
                {formatCurrency(summary.netProfit)}
              </strong>
            </div>
          </div>
        </article>

        <article className="finance-panel transactions-panel">
          <div className="finance-panel-heading">
            <div>
              <h3>Recent Transactions</h3>
              <p>Latest sales, income, and expenses.</p>
            </div>
          </div>

          {summary.recentTransactions.length === 0 ? (
            <div className="finance-empty-transactions">
              <div className="transaction-placeholder-icon">৳</div>
              <h4>No transactions yet</h4>
              <p>Your income and expenses will appear here.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
              {summary.recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <div>
                    <strong style={{ display: 'block', fontSize: '13px' }}>{tx.title}</strong>
                    <small style={{ color: '#64748b', fontSize: '11px' }}>{tx.date}</small>
                  </div>
                  <strong style={{ color: tx.type === 'income' ? '#15803d' : '#dc2626', whiteSpace: 'nowrap' }}>
                    {tx.type === 'income' ? '+' : '−'} {formatCurrency(tx.amount)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      <section className="finance-modules">
        <div className="finance-section-heading">
          <div>
            <h3>Financial Management</h3>
            <p>Manage every part of your business finances.</p>
          </div>
        </div>

        <div className="finance-module-grid">
          {financeSections.map((section) => (
            <button
              type="button"
              className="finance-module-card"
              key={section.title}
              onClick={() => {
                if (section.hash) {
                  window.location.hash = section.hash
                }
              }}
            >
              <div className="finance-module-icon">{section.icon}</div>

              <div>
                <h4>{section.title}</h4>
                <p>{section.description}</p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

export default FinancePage
