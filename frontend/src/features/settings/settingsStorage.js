import { pushToBackend } from '../../services/cloudSync'

const getSettingsKey = (businessId) => `npulse-settings-${businessId}`

export const DEFAULT_SETTINGS = {
  businessName: 'nPulse Store',
  ownerName: 'Business Owner',
  phone: '',
  email: '',
  address: '',
  language: 'en',
  currency: 'BDT',
  plan: 'free',
}

export function getSettings(businessId) {
  if (!businessId) return { ...DEFAULT_SETTINGS }

  try {
    const stored = localStorage.getItem(getSettingsKey(businessId))
    if (!stored) return { ...DEFAULT_SETTINGS }
    return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) }
  } catch (error) {
    console.error('Could not load settings:', error)
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(businessId, settings) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  const next = {
    ...DEFAULT_SETTINGS,
    ...settings,
    updatedAt: new Date().toISOString(),
  }

  localStorage.setItem(getSettingsKey(businessId), JSON.stringify(next))
  window.dispatchEvent(new Event('npulse-settings-updated'))
  pushToBackend('/settings', 'PUT', {
    name: next.businessName,
    ownerName: next.ownerName,
    phone: next.phone,
    email: next.email,
    address: next.address,
    language: next.language,
    currency: next.currency,
    plan: next.plan,
  })
  return next
}

function readJson(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function exportBusinessBackup(businessId) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    businessId,
    data: {
      settings: getSettings(businessId),
      products: readJson(`npulse-products-${businessId}`, []),
      batches: readJson(`npulse-batches-${businessId}`, []),
      customers: readJson(`npulse-customers-${businessId}`, []),
      employees: readJson(`npulse-employees-${businessId}`, []),
      orders: readJson('npulse-orders', []),
      ordersTrash: readJson('npulse-orders-trash', []),
      income: readJson('npulse-income', []),
      expenses: readJson('npulse-expenses', []),
    },
  }
}

export function importBusinessBackup(businessId, backup) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  if (!backup || typeof backup !== 'object' || !backup.data) {
    throw new Error('Invalid backup file format.')
  }

  const { data } = backup

  if (data.settings && typeof data.settings === 'object') {
    localStorage.setItem(
      getSettingsKey(businessId),
      JSON.stringify({ ...DEFAULT_SETTINGS, ...data.settings }),
    )
  }

  if (Array.isArray(data.products)) {
    localStorage.setItem(
      `npulse-products-${businessId}`,
      JSON.stringify(data.products),
    )
  }

  if (Array.isArray(data.batches)) {
    localStorage.setItem(
      `npulse-batches-${businessId}`,
      JSON.stringify(data.batches),
    )
  }

  if (Array.isArray(data.customers)) {
    localStorage.setItem(
      `npulse-customers-${businessId}`,
      JSON.stringify(data.customers),
    )
  }

  if (Array.isArray(data.employees)) {
    localStorage.setItem(
      `npulse-employees-${businessId}`,
      JSON.stringify(data.employees),
    )
  }

  if (Array.isArray(data.orders)) {
    localStorage.setItem('npulse-orders', JSON.stringify(data.orders))
  }

  if (Array.isArray(data.ordersTrash)) {
    localStorage.setItem(
      'npulse-orders-trash',
      JSON.stringify(data.ordersTrash),
    )
  }

  if (Array.isArray(data.income)) {
    localStorage.setItem('npulse-income', JSON.stringify(data.income))
  }

  if (Array.isArray(data.expenses)) {
    localStorage.setItem('npulse-expenses', JSON.stringify(data.expenses))
  }

  ;[
    'npulse-settings-updated',
    'npulse-products-updated',
    'npulse-batches-updated',
    'npulse-customers-updated',
    'npulse-employees-updated',
    'npulse-orders-updated',
    'npulse-income-updated',
    'npulse-expenses-updated',
  ].forEach((eventName) => {
    window.dispatchEvent(new Event(eventName))
  })
}
