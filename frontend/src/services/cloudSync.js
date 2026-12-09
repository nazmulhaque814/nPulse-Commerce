import { apiRequest, getAuthToken } from './apiClient'

function mapProductFromDb(row) {
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    category: row.category || 'Uncategorized',
    sellingPrice: Number(row.selling_price || 0),
    unit: row.unit || 'Piece',
    lowStockAlertQty: Number(row.low_stock_alert_qty ?? 5),
    imageUrl: row.image_url || '',
    status: row.status || 'Active',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapBatchFromDb(row) {
  return {
    id: row.id,
    productId: row.product_id,
    batchCode: row.batch_code,
    purchasedQty: Number(row.purchased_qty || 0),
    remainingQty: Number(row.remaining_qty || 0),
    totalPurchaseCost:
      row.total_purchase_cost != null ? Number(row.total_purchase_cost) : 0,
    unitCost: row.unit_cost != null ? Number(row.unit_cost) : 0,
    purchasedAt: row.purchased_at,
    adjustments: Array.isArray(row.adjustments) ? row.adjustments : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapOrderFromDb(row) {
  return {
    id: row.order_code || row.id,
    dbId: row.id,
    customer: row.customer_name,
    phone: row.customer_phone,
    email: row.customer_email || 'No email provided',
    productId: row.product_id || '',
    batchId: row.batch_id || '',
    batchCode: row.batch_code || '',
    product: row.product_name,
    items: Number(row.quantity || 1),
    amount: Number(row.amount || 0),
    costPrice:
      row.unit_cost_snapshot != null ? Number(row.unit_cost_snapshot) : null,
    unitCostSnapshot:
      row.unit_cost_snapshot != null ? Number(row.unit_cost_snapshot) : null,
    paidAmount: Number(row.paid_amount || 0),
    dueAmount: Number(row.due_amount || 0),
    status: row.status || 'Pending',
    priority: row.priority || 'Normal',
    deadline: row.deadline ? String(row.deadline).slice(0, 16) : '',
    actionTag: row.action_tag || '',
    moderatorName: row.moderator_name || '',
    packingStaffName: row.packing_staff_name || '',
    packedAt: row.packed_at || '',
    notes: Array.isArray(row.notes) ? row.notes : [],
    issues: Array.isArray(row.issues) ? row.issues : [],
    date: row.created_at
      ? new Date(row.created_at).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '',
    createdAt: row.created_at,
    deletedAt: row.deleted_at || undefined,
    photoIds: [],
  }
}

function mapCustomerFromDb(row) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email || '',
    address: row.address || '',
    notes: row.notes || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapEmployeeFromDb(row) {
  const roleMap = {
    moderator: 'Moderator',
    packing_staff: 'Packing Staff',
    manager: 'Manager',
    sales: 'Sales',
    delivery: 'Delivery',
  }
  return {
    id: row.id,
    name: row.name,
    phone: row.phone || '',
    email: row.email || '',
    role: roleMap[row.role] || row.role || 'Moderator',
    salary: Number(row.salary || 0),
    status: row.status || 'Active',
    imageUrl: row.image_url || '',
    permissions: row.permissions || {},
    createdAt: row.created_at,
  }
}

export async function syncFromBackend(businessId, canViewFinance = false) {
  if (!getAuthToken() || !businessId) return false

  try {
    const [products, batches, orders, trash, customers] = await Promise.all([
      apiRequest('/products'),
      apiRequest('/batches'),
      apiRequest('/orders'),
      apiRequest('/orders?trash=true'),
      apiRequest('/customers'),
    ])

    localStorage.setItem(
      `npulse-products-${businessId}`,
      JSON.stringify(products.map(mapProductFromDb)),
    )
    localStorage.setItem(
      `npulse-batches-${businessId}`,
      JSON.stringify(batches.map(mapBatchFromDb)),
    )
    localStorage.setItem(
      'npulse-orders',
      JSON.stringify(orders.map(mapOrderFromDb)),
    )
    localStorage.setItem(
      'npulse-orders-trash',
      JSON.stringify(trash.map(mapOrderFromDb)),
    )
    localStorage.setItem(
      `npulse-customers-${businessId}`,
      JSON.stringify(customers.map(mapCustomerFromDb)),
    )

    if (canViewFinance) {
      const [employees, income, expenses, settings, memories] =
        await Promise.all([
          apiRequest('/employees').catch(() => null),
          apiRequest('/finance/income').catch(() => null),
          apiRequest('/finance/expenses').catch(() => null),
          apiRequest('/settings').catch(() => null),
          apiRequest('/settings/ai-memories').catch(() => null),
        ])

      if (Array.isArray(employees)) {
        localStorage.setItem(
          `npulse-employees-${businessId}`,
          JSON.stringify(employees.map(mapEmployeeFromDb)),
        )
      }
      if (Array.isArray(income)) {
        localStorage.setItem(
          'npulse-income',
          JSON.stringify(
            income.map((i) => ({
              id: i.id,
              source: i.source,
              amount: Number(i.amount || 0),
              date: i.entry_date ? String(i.entry_date).slice(0, 10) : '',
              notes: i.notes || '',
            })),
          ),
        )
      }
      if (Array.isArray(expenses)) {
        localStorage.setItem(
          'npulse-expenses',
          JSON.stringify(
            expenses.map((e) => ({
              id: e.id,
              title: e.title,
              category: e.category || 'Operations',
              amount: Number(e.amount || 0),
              date: e.entry_date ? String(e.entry_date).slice(0, 10) : '',
              employeeName: e.employee_name || '',
              notes: e.notes || '',
            })),
          ),
        )
      }
      if (settings) {
        localStorage.setItem(
          `npulse-settings-${businessId}`,
          JSON.stringify({
            businessName: settings.name || 'nPulse Store',
            ownerName: settings.owner_name || 'Business Owner',
            phone: settings.phone || '',
            email: settings.email || '',
            address: settings.address || '',
            language: settings.language || 'en',
            currency: settings.currency || 'BDT',
            plan: settings.plan || 'free',
          }),
        )
      }
      if (Array.isArray(memories)) {
        localStorage.setItem(
          `npulse-ai-memory-${businessId}`,
          JSON.stringify(memories),
        )
      }
    }

    ;[
      'npulse-products-updated',
      'npulse-batches-updated',
      'npulse-orders-updated',
      'npulse-customers-updated',
      'npulse-employees-updated',
      'npulse-income-updated',
      'npulse-expenses-updated',
      'npulse-settings-updated',
    ].forEach((ev) => window.dispatchEvent(new Event(ev)))

    return true
  } catch (error) {
    console.warn('Cloud sync skipped:', error.message)
    return false
  }
}

export function pushToBackend(path, method = 'POST', body = undefined) {
  if (!getAuthToken()) return
  apiRequest(path, {
    method,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  }).catch((err) => {
    console.warn(`Background sync (${method} ${path}) failed:`, err.message)
  })
}
