import { pushToBackend } from '../../services/cloudSync'

const getCustomerStorageKey = (businessId) => `npulse-customers-${businessId}`
const ORDERS_KEY = 'npulse-orders'

export function getCustomers(businessId) {
  if (!businessId) return []

  try {
    const stored = localStorage.getItem(getCustomerStorageKey(businessId))
    const parsed = stored ? JSON.parse(stored) : []
    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    console.error('Could not load customers:', error)
    return []
  }
}

export function saveCustomers(businessId, customers) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  localStorage.setItem(
    getCustomerStorageKey(businessId),
    JSON.stringify(customers),
  )

  window.dispatchEvent(new Event('npulse-customers-updated'))
}

export function addCustomer(businessId, customer) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  const name = customer.name?.trim()
  const phone = customer.phone?.trim()

  if (!name) {
    throw new Error('Customer name is required.')
  }

  if (!phone) {
    throw new Error('Phone number is required.')
  }

  const customers = getCustomers(businessId)
  const duplicate = customers.some(
    (item) => item.phone.trim() === phone,
  )

  if (duplicate) {
    throw new Error('A customer with this phone number already exists.')
  }

  const newCustomer = {
    id: crypto.randomUUID(),
    name,
    phone,
    email: customer.email?.trim() || '',
    address: customer.address?.trim() || '',
    notes: customer.notes?.trim() || '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  saveCustomers(businessId, [newCustomer, ...customers])
  pushToBackend('/customers', 'POST', newCustomer)
  return newCustomer
}

export function updateCustomer(businessId, customerId, updates) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  const customers = getCustomers(businessId)
  const existing = customers.find((item) => item.id === customerId)

  if (!existing) {
    throw new Error('Customer not found.')
  }

  const name = (updates.name ?? existing.name)?.trim()
  const phone = (updates.phone ?? existing.phone)?.trim()

  if (!name) {
    throw new Error('Customer name is required.')
  }

  if (!phone) {
    throw new Error('Phone number is required.')
  }

  const duplicate = customers.some(
    (item) => item.id !== customerId && item.phone.trim() === phone,
  )

  if (duplicate) {
    throw new Error('A customer with this phone number already exists.')
  }

  const updated = {
    ...existing,
    ...updates,
    name,
    phone,
    email: (updates.email ?? existing.email ?? '').trim(),
    address: (updates.address ?? existing.address ?? '').trim(),
    notes: (updates.notes ?? existing.notes ?? '').trim(),
    updatedAt: new Date().toISOString(),
  }

  saveCustomers(
    businessId,
    customers.map((item) => (item.id === customerId ? updated : item)),
  )
  pushToBackend(`/customers/${customerId}`, 'PUT', updated)

  return updated
}

export function deleteCustomer(businessId, customerId) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  const customers = getCustomers(businessId)
  saveCustomers(
    businessId,
    customers.filter((item) => item.id !== customerId),
  )
  pushToBackend(`/customers/${customerId}`, 'DELETE')
}

function readOrders() {
  try {
    const stored = localStorage.getItem(ORDERS_KEY)
    const parsed = stored ? JSON.parse(stored) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/**
 * Combines saved customer profiles with order-derived customer records
 * so every buyer in Orders automatically has order history & due totals.
 */
export function getCustomerDirectory(businessId) {
  const savedCustomers = getCustomers(businessId)
  const orders = readOrders()

  const map = new Map()

  for (const customer of savedCustomers) {
    const key = (customer.phone || customer.name || customer.id)
      .trim()
      .toLowerCase()

    map.set(key, {
      ...customer,
      isSaved: true,
      orders: [],
      totalOrders: 0,
      completedOrders: 0,
      totalSpent: 0,
      totalPaid: 0,
      totalDue: 0,
      lastOrderDate: null,
    })
  }

  for (const order of orders) {
    const phone = (order.phone || '').trim()
    const name = (order.customer || '').trim()
    const key = (phone || name).toLowerCase()

    if (!key) continue

    if (!map.has(key)) {
      map.set(key, {
        id: `order-customer-${key}`,
        name: name || 'Unknown Customer',
        phone: phone || '—',
        email:
          order.email && order.email !== 'No email provided'
            ? order.email
            : '',
        address: '',
        notes: '',
        isSaved: false,
        orders: [],
        totalOrders: 0,
        completedOrders: 0,
        totalSpent: 0,
        totalPaid: 0,
        totalDue: 0,
        lastOrderDate: null,
      })
    }

    const entry = map.get(key)
    entry.orders.push(order)
    entry.totalOrders += 1

    if (order.status !== 'Cancelled') {
      const amount = Number(order.amount || 0)
      const paid =
        order.paidAmount != null ? Number(order.paidAmount) : amount
      const due =
        order.dueAmount != null
          ? Number(order.dueAmount)
          : Math.max(0, amount - paid)

      entry.totalSpent += amount
      entry.totalPaid += paid
      entry.totalDue += due
    }

    if (order.status === 'Completed') {
      entry.completedOrders += 1
    }

    if (!entry.lastOrderDate && order.date) {
      entry.lastOrderDate = order.date
    }
  }

  return Array.from(map.values())
}
