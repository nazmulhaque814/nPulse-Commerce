
import { pushToBackend } from '../../services/cloudSync'

const getBatchStorageKey = (businessId) => {
  return `npulse-batches-${businessId}`
}

export function getBatches(businessId) {
  if (!businessId) return []

  try {
    const stored = localStorage.getItem(
      getBatchStorageKey(businessId)
    )

    return stored ? JSON.parse(stored) : []
  } catch (error) {
    console.error('Could not load batches:', error)
    return []
  }
}

export function saveBatches(businessId, batches) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  localStorage.setItem(
    getBatchStorageKey(businessId),
    JSON.stringify(batches)
  )

  window.dispatchEvent(
    new Event('npulse-batches-updated')
  )
}

export function addBatch(businessId, batch) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  const batchCode = batch.batchCode?.trim()

  if (!batchCode) {
    throw new Error('Batch Code is required.')
  }

  const purchasedQty = Number(batch.purchasedQty)
  const totalPurchaseCost = Number(batch.totalPurchaseCost)

  if (!Number.isInteger(purchasedQty) || purchasedQty <= 0) {
    throw new Error('Purchased quantity must be a positive integer.')
  }

  if (!Number.isFinite(totalPurchaseCost) || totalPurchaseCost < 0) {
    throw new Error('Enter a valid purchase cost.')
  }

  if (!batch.productId) {
    throw new Error('Please select a product.')
  }

  const batches = getBatches(businessId)

  const duplicateCode = batches.some(
    (item) =>
      item.batchCode.toLowerCase() === batchCode.toLowerCase()
  )

  if (duplicateCode) {
    throw new Error('This Batch Code already exists.')
  }

  const newBatch = {
    id: crypto.randomUUID(),
    productId: batch.productId,
    batchCode,
    purchasedQty,
    remainingQty: purchasedQty,
    totalPurchaseCost,
    unitCost: totalPurchaseCost / purchasedQty,
    purchasedAt: batch.purchasedAt || new Date().toISOString(),
    adjustments: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  saveBatches(businessId, [newBatch, ...batches])
  pushToBackend('/batches', 'POST', newBatch)

  return newBatch
}

export function updateBatch(businessId, batchId, updates) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  const batches = getBatches(businessId)
  const existing = batches.find((item) => item.id === batchId)

  if (!existing) {
    throw new Error('Batch not found.')
  }

  const batchCode = (updates.batchCode ?? existing.batchCode)?.trim()

  if (!batchCode) {
    throw new Error('Batch Code is required.')
  }

  const duplicateCode = batches.some(
    (item) =>
      item.id !== batchId &&
      item.batchCode.toLowerCase() === batchCode.toLowerCase(),
  )

  if (duplicateCode) {
    throw new Error('This Batch Code already exists.')
  }

  const purchasedQty =
    updates.purchasedQty !== undefined
      ? Number(updates.purchasedQty)
      : existing.purchasedQty

  const totalPurchaseCost =
    updates.totalPurchaseCost !== undefined
      ? Number(updates.totalPurchaseCost)
      : existing.totalPurchaseCost

  if (!Number.isInteger(purchasedQty) || purchasedQty <= 0) {
    throw new Error('Purchased quantity must be a positive integer.')
  }

  if (!Number.isFinite(totalPurchaseCost) || totalPurchaseCost < 0) {
    throw new Error('Enter a valid purchase cost.')
  }

  const qtyDelta = purchasedQty - Number(existing.purchasedQty)
  const nextRemainingQty = Number(existing.remainingQty) + qtyDelta

  if (nextRemainingQty < 0) {
    throw new Error(
      'Purchased quantity cannot be less than already used stock.',
    )
  }

  const updatedBatch = {
    ...existing,
    productId: updates.productId || existing.productId,
    batchCode,
    purchasedQty,
    remainingQty: nextRemainingQty,
    totalPurchaseCost,
    unitCost: totalPurchaseCost / purchasedQty,
    purchasedAt: updates.purchasedAt || existing.purchasedAt,
    updatedAt: new Date().toISOString(),
  }

  saveBatches(
    businessId,
    batches.map((item) => (item.id === batchId ? updatedBatch : item)),
  )
  pushToBackend(`/batches/${batchId}`, 'PUT', updatedBatch)

  return updatedBatch
}

export function adjustBatchStock(
  businessId,
  batchId,
  newRemainingQty,
  reason = '',
) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  const nextQty = Number(newRemainingQty)

  if (!Number.isInteger(nextQty) || nextQty < 0) {
    throw new Error('Remaining quantity must be zero or a positive integer.')
  }

  const batches = getBatches(businessId)
  const existing = batches.find((item) => item.id === batchId)

  if (!existing) {
    throw new Error('Batch not found.')
  }

  const previousQty = Number(existing.remainingQty || 0)
  const adjustment = {
    id: crypto.randomUUID(),
    previousQty,
    newQty: nextQty,
    delta: nextQty - previousQty,
    reason: reason.trim() || 'Manual stock adjustment',
    adjustedAt: new Date().toISOString(),
  }

  const updatedBatch = {
    ...existing,
    remainingQty: nextQty,
    adjustments: [adjustment, ...(existing.adjustments || [])],
    updatedAt: new Date().toISOString(),
  }

  saveBatches(
    businessId,
    batches.map((item) => (item.id === batchId ? updatedBatch : item)),
  )
  pushToBackend(`/batches/${batchId}/adjust`, 'PATCH', {
    newRemainingQty: nextQty,
    reason,
  })

  return updatedBatch
}

export function deleteBatch(businessId, batchId) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  const batches = getBatches(businessId)
  const existing = batches.find((item) => item.id === batchId)

  if (!existing) {
    throw new Error('Batch not found.')
  }

  if (Number(existing.remainingQty) < Number(existing.purchasedQty)) {
    throw new Error(
      'Cannot delete a batch that has already been used in orders.',
    )
  }

  saveBatches(
    businessId,
    batches.filter((item) => item.id !== batchId),
  )
  pushToBackend(`/batches/${batchId}`, 'DELETE')
}

export function deductBatchStock(businessId, batchId, quantity) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  const qty = Number(quantity)

  if (!Number.isInteger(qty) || qty <= 0) {
    throw new Error('Order quantity must be a positive integer.')
  }

  const batches = getBatches(businessId)
  const existing = batches.find((item) => item.id === batchId)

  if (!existing) {
    throw new Error('Selected batch was not found.')
  }

  const available = Number(existing.remainingQty || 0)

  if (qty > available) {
    throw new Error(
      `Insufficient stock in batch ${existing.batchCode}. Only ${available} available.`,
    )
  }

  const updatedBatch = {
    ...existing,
    remainingQty: available - qty,
    updatedAt: new Date().toISOString(),
  }

  saveBatches(
    businessId,
    batches.map((item) => (item.id === batchId ? updatedBatch : item)),
  )

  return {
    batch: updatedBatch,
    unitCostSnapshot: Number(existing.unitCost || 0),
  }
}

export function restoreBatchStock(businessId, batchId, quantity) {
  if (!businessId || !batchId) return null

  const qty = Number(quantity)

  if (!Number.isInteger(qty) || qty <= 0) return null

  const batches = getBatches(businessId)
  const existing = batches.find((item) => item.id === batchId)

  if (!existing) return null

  const updatedBatch = {
    ...existing,
    remainingQty: Number(existing.remainingQty || 0) + qty,
    updatedAt: new Date().toISOString(),
  }

  saveBatches(
    businessId,
    batches.map((item) => (item.id === batchId ? updatedBatch : item)),
  )

  return updatedBatch
}
