
import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import './MonthlyPerformance.css'

const ORDERS_KEY = 'npulse-orders'
const EXPENSES_KEY = 'npulse-expenses'
const TOOLTIP_WIDTH = 210
const TOOLTIP_HEIGHT = 112
const TOOLTIP_GAP = 12

const periodOptions = [
  { label: 'Last 6 months', value: '6' },
  { label: 'Last 12 months', value: '12' },
  { label: 'This year', value: 'year' },
]

function readArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function formatCurrency(value) {
  return `৳${Number(value || 0).toLocaleString('en-BD', {
    maximumFractionDigits: 2,
  })}`
}

function parseDate(value) {
  if (!value) return null

  // Handles ISO dates and strings such as "24 Oct 2026".
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return null

  return date
}

function getMonthlyData() {
  const orders = readArray(ORDERS_KEY)
  const expenses = readArray(EXPENSES_KEY)
  const now = new Date()

  const months = []

  for (let offset = 11; offset >= 0; offset -= 1) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() - offset,
      1,
    )

    months.push({
      month: date.toLocaleDateString('en-US', { month: 'short' }),
      year: date.getFullYear(),
      sales: 0,
      expenses: 0,
      key: `${date.getFullYear()}-${date.getMonth()}`,
    })
  }

  const monthLookup = new Map(
    months.map((item) => [item.key, item]),
  )

  orders.forEach((order) => {
    const date = parseDate(order.date)
    if (!date) return

    const key = `${date.getFullYear()}-${date.getMonth()}`
    const month = monthLookup.get(key)

    if (!month) return

    if (order.status === 'Completed') {
      month.sales += Number(order.amount || 0)

      if (
        order.costPrice !== null &&
        order.costPrice !== undefined &&
        order.costPrice !== '' &&
        Number.isFinite(Number(order.costPrice))
      ) {
        month.expenses +=
          Number(order.costPrice) *
          Number(order.items || order.quantity || 1)
      }
    }
  })

  expenses.forEach((expense) => {
    const date = parseDate(expense.date || expense.createdAt)
    if (!date) return

    const key = `${date.getFullYear()}-${date.getMonth()}`
    const month = monthLookup.get(key)

    if (month) {
      month.expenses += Number(expense.amount || 0)
    }
  })

  return months
}

function MonthlyPerformance() {
  const [period, setPeriod] = useState('12')
  const [selectedMonth, setSelectedMonth] = useState(null)
  const [activeTooltip, setActiveTooltip] = useState(null)

  // Re-read the stored data when the Dashboard component mounts.
  const monthlyData = useMemo(() => getMonthlyData(), [])

  const visibleData = useMemo(() => {
    if (period === 'year') {
      return monthlyData.filter(
        (item) => item.year === new Date().getFullYear(),
      )
    }

    return monthlyData.slice(-Number(period))
  }, [monthlyData, period])

  const totalSales = visibleData.reduce(
    (sum, item) => sum + item.sales,
    0,
  )

  const totalExpenses = visibleData.reduce(
    (sum, item) => sum + item.expenses,
    0,
  )

  const totalProfit = totalSales - totalExpenses

  const maxValue = Math.max(
    20000,
    ...visibleData.flatMap((item) => [
      item.sales,
      item.expenses,
    ]),
  )

  const chartMax = Math.ceil(maxValue / 20000) * 20000

  function getTooltipPosition(button) {
    const rect = button.getBoundingClientRect()

    const left = Math.max(
      12,
      Math.min(
        rect.left + rect.width / 2 - TOOLTIP_WIDTH / 2,
        window.innerWidth - TOOLTIP_WIDTH - 12,
      ),
    )

    const top = Math.max(
      12,
      rect.top - TOOLTIP_HEIGHT - TOOLTIP_GAP,
    )

    return { left, top }
  }

  function showTooltip(item, button) {
    const position = getTooltipPosition(button)

    setActiveTooltip({
      ...item,
      ...position,
      key: item.key,
    })
  }

  function changePeriod(event) {
    setPeriod(event.target.value)
    setSelectedMonth(null)
    setActiveTooltip(null)
  }

  function handleMonthClick(item, event) {
    const key = item.key

    if (selectedMonth === key) {
      setSelectedMonth(null)
      setActiveTooltip(null)
      return
    }

    setSelectedMonth(key)
    showTooltip(item, event.currentTarget)
  }

  return (
    <section
      className="performance-card"
      aria-labelledby="performance-title"
    >
      <div className="performance-header">
        <div className="performance-heading">
          <span className="performance-eyebrow">ANALYTICS</span>
          <h2 id="performance-title">Monthly Performance</h2>
          <p>Compare your sales and recorded expenses over time.</p>
        </div>

        <label className="performance-period-label">
          <span className="sr-only">Select reporting period</span>
          <select
            className="performance-period"
            value={period}
            onChange={changePeriod}
          >
            {periodOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="performance-summary">
        <div className="summary-item">
          <span className="summary-label">Total Sales</span>
          <strong className="summary-value sales-value">
            {formatCurrency(totalSales)}
          </strong>
        </div>

        <div className="summary-item">
          <span className="summary-label">Total Expenses</span>
          <strong className="summary-value expenses-value">
            {formatCurrency(totalExpenses)}
          </strong>
        </div>

        <div className="summary-item">
          <span className="summary-label">Net Difference</span>
          <strong
            className={`summary-value ${
              totalProfit >= 0 ? 'profit-value' : 'loss-value'
            }`}
          >
            {formatCurrency(totalProfit)}
          </strong>
        </div>
      </div>

      <div className="performance-legend">
        <span className="legend-item">
          <span className="legend-dot sales-dot" />
          Sales
        </span>

        <span className="legend-item">
          <span className="legend-dot expenses-dot" />
          Expenses
        </span>
      </div>

      <div className="performance-chart">
        <div className="chart-y-axis" aria-hidden="true">
          <span>{formatCurrency(chartMax)}</span>
          <span>{formatCurrency(chartMax * 0.75)}</span>
          <span>{formatCurrency(chartMax * 0.5)}</span>
          <span>{formatCurrency(chartMax * 0.25)}</span>
          <span>৳0</span>
        </div>

        <div className="chart-scroll-area">
          <div className="chart-main">
            <div className="chart-grid-lines" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>

            <div
              className="chart-columns"
              style={{ '--month-count': Math.max(visibleData.length, 1) }}
            >
              {visibleData.map((item) => {
                const isSelected = selectedMonth === item.key

                return (
                  <button
                    className={`chart-month ${
                      isSelected ? 'selected' : ''
                    }`}
                    key={item.key}
                    type="button"
                    aria-label={`${item.month} ${item.year}: Sales ${formatCurrency(item.sales)}, Expenses ${formatCurrency(item.expenses)}`}
                    aria-pressed={isSelected}
                    onMouseEnter={(event) => {
                      if (
                        window.matchMedia(
                          '(hover: hover) and (pointer: fine)',
                        ).matches
                      ) {
                        showTooltip(item, event.currentTarget)
                      }
                    }}
                    onMouseLeave={() => {
                      if (
                        window.matchMedia(
                          '(hover: hover) and (pointer: fine)',
                        ).matches
                      ) {
                        setActiveTooltip((current) =>
                          current?.key === item.key ? null : current,
                        )
                      }
                    }}
                    onFocus={(event) =>
                      showTooltip(item, event.currentTarget)
                    }
                    onBlur={() => {
                      if (selectedMonth !== item.key) {
                        setActiveTooltip((current) =>
                          current?.key === item.key ? null : current,
                        )
                      }
                    }}
                    onClick={(event) =>
                      handleMonthClick(item, event)
                    }
                  >
                    <span className="chart-bar-group">
                      <span
                        className="chart-bar chart-bar-sales"
                        style={{
                          height: `${Math.min(
                            (item.sales / chartMax) * 100,
                            100,
                          )}%`,
                        }}
                      />

                      <span
                        className="chart-bar chart-bar-expenses"
                        style={{
                          height: `${Math.min(
                            (item.expenses / chartMax) * 100,
                            100,
                          )}%`,
                        }}
                      />
                    </span>

                    <span className="chart-month-label">
                      {item.month}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <p className="performance-note">
        Calculated from locally saved orders and recorded expenses.
        Completed orders without a unit cost are excluded from product-cost
        totals until their cost is entered. Other expenses must be recorded
        separately to appear here.
      </p>

      {activeTooltip &&
        createPortal(
          <div
            className="chart-tooltip-floating"
            role="status"
            style={{
              left: `${activeTooltip.left}px`,
              top: `${activeTooltip.top}px`,
            }}
          >
            <strong>
              {activeTooltip.month} {activeTooltip.year}
            </strong>

            <span>
              <i className="tooltip-sales-dot" />
              Sales: {formatCurrency(activeTooltip.sales)}
            </span>

            <span>
              <i className="tooltip-expenses-dot" />
              Expenses: {formatCurrency(activeTooltip.expenses)}
            </span>
          </div>,
          document.body,
        )}
    </section>
  )
}

export default MonthlyPerformance
