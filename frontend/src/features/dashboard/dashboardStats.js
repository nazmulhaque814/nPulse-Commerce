
const ORDERS_KEY = 'npulse-orders'
const TRASH_KEY = 'npulse-orders-trash'
const EXPENSES_KEY = 'npulse-expenses'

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

export function getBusinessStats({ canViewFinance = true } = {}) {
  const orders = readArray(ORDERS_KEY)
  const trash = readArray(TRASH_KEY)
  const otherExpenses = readArray(EXPENSES_KEY)

  if (!canViewFinance) {
    const pendingCount = orders.filter((o) => o.status === 'Pending').length
    const courierCount = orders.filter(
      (o) => o.status === 'Submitted to Courier',
    ).length
    const completedCount = orders.filter(
      (o) => o.status === 'Completed',
    ).length

    return [
      {
        title: 'Total Orders',
        value: orders.length.toLocaleString('en-BD'),
        change: `${trash.length} in Recycle Bin`,
        icon: '▤',
      },
      {
        title: 'Pending Orders',
        value: pendingCount.toLocaleString('en-BD'),
        change: 'Awaiting processing',
        icon: '◷',
      },
      {
        title: 'In Courier',
        value: courierCount.toLocaleString('en-BD'),
        change: 'Submitted to courier',
        icon: '↗',
      },
      {
        title: 'Completed Orders',
        value: completedCount.toLocaleString('en-BD'),
        change: 'Delivered & completed',
        icon: '✓',
      },
    ]
  }

  const completedOrders = orders.filter(
    (order) => order.status === 'Completed',
  )

  const totalSales = completedOrders.reduce(
    (sum, order) => sum + Number(order.amount || 0),
    0,
  )

  const knownCostOrders = completedOrders.filter((order) => {
    const rawCost = order.unitCostSnapshot ?? order.costPrice
    const cost = Number(rawCost)

    return (
      rawCost !== null &&
      rawCost !== undefined &&
      rawCost !== '' &&
      Number.isFinite(cost) &&
      cost >= 0
    )
  })

  const costOfGoods = knownCostOrders.reduce((sum, order) => {
    const quantity = Number(order.items || order.quantity || 1)
    const unitCost = Number(order.unitCostSnapshot ?? order.costPrice)

    return sum + unitCost * (Number.isFinite(quantity) ? quantity : 1)
  }, 0)

  const totalOtherExpenses = otherExpenses.reduce(
    (sum, expense) => {
      const amount = Number(expense.amount)
      return sum + (
        Number.isFinite(amount) && amount > 0 ? amount : 0
      )
    },
    0,
  )

  const missingCostCount =
    completedOrders.length - knownCostOrders.length

  const totalExpenses = costOfGoods + totalOtherExpenses
  const netProfit = totalSales - totalExpenses

  return [
    {
      title: 'Total Sales',
      value: formatCurrency(totalSales),
      change: 'Completed orders only',
      icon: '↗',
    },
    {
      title: 'Total Orders',
      value: orders.length.toLocaleString('en-BD'),
      change: `${trash.length} in Recycle Bin`,
      icon: '▤',
    },
    {
      title: 'Total Expenses',
      value: formatCurrency(totalExpenses),
      change: 'Product costs + other expenses',
      icon: '↘',
    },
    {
      title: 'Net Profit',
      value: missingCostCount > 0
        ? 'Incomplete'
        : formatCurrency(netProfit),
      change: missingCostCount > 0
        ? `${missingCostCount} completed order(s) missing cost`
        : 'Sales minus recorded expenses',
      icon: '৳',
    },
  ]
}
