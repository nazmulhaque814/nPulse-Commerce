
import { pushToBackend } from '../../services/cloudSync'

const getProductStorageKey = (businessId) => {
  return `npulse-products-${businessId}`
}

export function getProducts(businessId) {
  if (!businessId) return []

  try {
    const stored = localStorage.getItem(
      getProductStorageKey(businessId)
    )

    return stored ? JSON.parse(stored) : []
  } catch (error) {
    console.error('Could not load products:', error)
    return []
  }
}

export function saveProducts(businessId, products) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  localStorage.setItem(
    getProductStorageKey(businessId),
    JSON.stringify(products)
  )

  window.dispatchEvent(
    new Event('npulse-products-updated')
  )
}

export function addProduct(businessId, product) {
  if (!businessId) {
    throw new Error('Business ID is required.')
  }

  const name = product.name?.trim()
  const sku = product.sku?.trim()

  if (!name) {
    throw new Error('Product name is required.')
  }

  if (!sku) {
    throw new Error('Product SKU is required.')
  }

  const sellingPrice = Number(product.sellingPrice)
  const lowStockAlertQty = Number(
    product.lowStockAlertQty ?? 5
  )

  if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
    throw new Error('Enter a valid selling price.')
  }

  if (
    !Number.isInteger(lowStockAlertQty) ||
    lowStockAlertQty < 0
  ) {
    throw new Error('Enter a valid low stock quantity.')
  }

  const products = getProducts(businessId)

  const duplicateSku = products.some(
    (item) =>
      item.sku.toLowerCase() === sku.toLowerCase()
  )

  if (duplicateSku) {
    throw new Error('This SKU already exists.')
  }

  const newProduct = {
    id: crypto.randomUUID(),
    name,
    sku,
    category: product.category?.trim() || 'Uncategorized',
    sellingPrice,
    unit: product.unit || 'Piece',
    lowStockAlertQty,
    imageUrl: product.imageUrl || '',
    status: 'Active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  saveProducts(businessId, [newProduct, ...products])
  pushToBackend('/products', 'POST', newProduct)

  return newProduct
}

export function updateProduct(businessId, productId, updates) {
  const products = getProducts(businessId)

  const existingProduct = products.find(
    (item) => item.id === productId
  )

  if (!existingProduct) {
    throw new Error('Product not found.')
  }

  const updatedName = updates.name?.trim()
  const updatedSku = updates.sku?.trim()

  if (updatedName !== undefined && !updatedName) {
    throw new Error('Product name is required.')
  }

  if (updatedSku !== undefined && !updatedSku) {
    throw new Error('Product SKU is required.')
  }

  const nextSku = updatedSku || existingProduct.sku

  const duplicateSku = products.some(
    (item) =>
      item.id !== productId &&
      item.sku.toLowerCase() === nextSku.toLowerCase()
  )

  if (duplicateSku) {
    throw new Error('This SKU already exists.')
  }

  const updatedProduct = {
    ...existingProduct,
    ...updates,
    name: updatedName ?? existingProduct.name,
    sku: nextSku,
    sellingPrice:
      updates.sellingPrice !== undefined
        ? Number(updates.sellingPrice)
        : existingProduct.sellingPrice,
    lowStockAlertQty:
      updates.lowStockAlertQty !== undefined
        ? Number(updates.lowStockAlertQty)
        : existingProduct.lowStockAlertQty,
    updatedAt: new Date().toISOString(),
  }

  if (
    !Number.isFinite(updatedProduct.sellingPrice) ||
    updatedProduct.sellingPrice < 0
  ) {
    throw new Error('Enter a valid selling price.')
  }

  if (
    !Number.isInteger(updatedProduct.lowStockAlertQty) ||
    updatedProduct.lowStockAlertQty < 0
  ) {
    throw new Error('Enter a valid low stock quantity.')
  }

  const updatedProducts = products.map((item) =>
    item.id === productId ? updatedProduct : item
  )

  saveProducts(businessId, updatedProducts)
  pushToBackend(`/products/${productId}`, 'PUT', updatedProduct)

  return updatedProduct
}

export function archiveProduct(businessId, productId) {
  return updateProduct(businessId, productId, {
    status: 'Inactive',
  })
}
