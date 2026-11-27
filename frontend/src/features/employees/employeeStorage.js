const getEmployeeStorageKey = (businessId) => `npulse-employees-${businessId}`

export const DEFAULT_PERMISSIONS = {
  canCreateOrders: true,
  canManageInventory: true,
  canViewPurchaseCost: false,
  canViewFinance: false,
}

export function getEmployees(businessId) {
  if (!businessId) return []

  try {
    const stored = localStorage.getItem(getEmployeeStorageKey(businessId))
    const parsed = stored ? JSON.parse(stored) : []
    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    console.error('Could not load employees:', error)
    return []
  }
}

export function saveEmployees(businessId, employees) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  localStorage.setItem(
    getEmployeeStorageKey(businessId),
    JSON.stringify(employees),
  )

  window.dispatchEvent(new Event('npulse-employees-updated'))
}

export function addEmployee(businessId, employee) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  const name = employee.name?.trim()
  const phone = employee.phone?.trim()

  if (!name) {
    throw new Error('Employee name is required.')
  }

  if (!phone) {
    throw new Error('Phone number is required.')
  }

  const salary = Number(employee.salary || 0)
  if (!Number.isFinite(salary) || salary < 0) {
    throw new Error('Enter a valid monthly salary.')
  }

  const employees = getEmployees(businessId)
  const duplicate = employees.some((item) => item.phone.trim() === phone)

  if (duplicate) {
    throw new Error('An employee with this phone number already exists.')
  }

  const newEmployee = {
    id: crypto.randomUUID(),
    name,
    phone,
    email: employee.email?.trim() || '',
    role: employee.role || 'Moderator',
    salary,
    status: employee.status || 'Active',
    imageUrl: employee.imageUrl || '',
    permissions: {
      ...DEFAULT_PERMISSIONS,
      ...(employee.permissions || {}),
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  saveEmployees(businessId, [newEmployee, ...employees])
  return newEmployee
}

export function updateEmployee(businessId, employeeId, updates) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  const employees = getEmployees(businessId)
  const existing = employees.find((item) => item.id === employeeId)

  if (!existing) {
    throw new Error('Employee not found.')
  }

  const name = (updates.name ?? existing.name)?.trim()
  const phone = (updates.phone ?? existing.phone)?.trim()

  if (!name) {
    throw new Error('Employee name is required.')
  }

  if (!phone) {
    throw new Error('Phone number is required.')
  }

  const salary =
    updates.salary !== undefined ? Number(updates.salary) : existing.salary

  if (!Number.isFinite(salary) || salary < 0) {
    throw new Error('Enter a valid monthly salary.')
  }

  const duplicate = employees.some(
    (item) => item.id !== employeeId && item.phone.trim() === phone,
  )

  if (duplicate) {
    throw new Error('An employee with this phone number already exists.')
  }

  const updated = {
    ...existing,
    ...updates,
    name,
    phone,
    email: (updates.email ?? existing.email ?? '').trim(),
    salary,
    imageUrl:
      updates.imageUrl !== undefined
        ? updates.imageUrl
        : existing.imageUrl || '',
    permissions: {
      ...DEFAULT_PERMISSIONS,
      ...(existing.permissions || {}),
      ...(updates.permissions || {}),
    },
    updatedAt: new Date().toISOString(),
  }

  saveEmployees(
    businessId,
    employees.map((item) => (item.id === employeeId ? updated : item)),
  )

  return updated
}

export function deleteEmployee(businessId, employeeId) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  const employees = getEmployees(businessId)
  saveEmployees(
    businessId,
    employees.filter((item) => item.id !== employeeId),
  )
}
