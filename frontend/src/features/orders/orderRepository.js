const ORDERS_KEY = 'npulse-orders'
const TRASH_KEY = 'npulse-orders-trash'

function readData(key, fallback) {
  try {
    const stored = localStorage.getItem(key)

    if (stored === null) {
      return fallback
    }

    const parsed = JSON.parse(stored)

    return Array.isArray(parsed) ? parsed : fallback
  } catch (error) {
    console.error(`Failed to read ${key}:`, error)
    return fallback
  }
}

function writeData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    return true
  } catch (error) {
    console.error(`Failed to save ${key}:`, error)
    return false
  }
}

export function getOrders(fallback = []) {
  return readData(ORDERS_KEY, fallback)
}

export function saveOrders(orders) {
  return writeData(ORDERS_KEY, orders)
}

export function getTrash() {
  return readData(TRASH_KEY, [])
}

export function saveTrash(trash) {
  return writeData(TRASH_KEY, trash)
}