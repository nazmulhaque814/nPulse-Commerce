
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useBusiness } from '../../contexts/BusinessContext'
import { getProducts } from '../products/productStorage'
import {
  getBatches,
  addBatch,
  updateBatch,
  adjustBatchStock,
  deleteBatch,
} from './batchStorage'
import './InventoryPage.css'

const initialForm = {
  productId: '',
  batchCode: '',
  purchasedQty: '',
  totalPurchaseCost: '',
  purchasedAt: new Date().toISOString().slice(0, 10),
}

export default function InventoryPage() {
  const { businessId, canViewPurchaseCost } = useBusiness()

  const [products, setProducts] = useState(() => getProducts(businessId))
  const [batches, setBatches] = useState(() => getBatches(businessId))
  const [search, setSearch] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingBatchId, setEditingBatchId] = useState(null)
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')

  // Stock adjustment modal states
  const [adjustingBatch, setAdjustingBatch] = useState(null)
  const [adjustQty, setAdjustQty] = useState('')
  const [adjustReason, setAdjustReason] = useState('')
  const [adjustError, setAdjustError] = useState('')

  // Stock overview states
  const [stockFilter, setStockFilter] = useState('all')
  const [showAllProducts, setShowAllProducts] = useState(false)
  const [selectedProductId, setSelectedProductId] = useState(null)

  const loadInventory = useCallback(() => {
    setProducts(getProducts(businessId))
    setBatches(getBatches(businessId))
  }, [businessId])

  useEffect(() => {
    const handleUpdate = () => loadInventory()

    window.addEventListener('npulse-products-updated', handleUpdate)
    window.addEventListener('npulse-batches-updated', handleUpdate)

    return () => {
      window.removeEventListener('npulse-products-updated', handleUpdate)
      window.removeEventListener('npulse-batches-updated', handleUpdate)
    }
  }, [loadInventory])

  const activeProducts = useMemo(
    () => products.filter((product) => product.status === 'Active'),
    [products]
  )

  // Batch information with product details
  const batchRows = useMemo(() => {
    return batches.map((batch) => {
      const product = products.find(
        (item) => item.id === batch.productId
      )

      return {
        ...batch,
        productName: product?.name || 'Unknown Product',
        sku: product?.sku || '—',
      }
    })
  }, [batches, products])

  // Batch search
  const filteredBatches = useMemo(() => {
    const query = search.toLowerCase().trim()

    if (!query) return batchRows

    return batchRows.filter((batch) =>
      [
        batch.productName,
        batch.sku,
        batch.batchCode,
      ].some((value) =>
        String(value || '').toLowerCase().includes(query)
      )
    )
  }, [batchRows, search])

  // Total stock calculation
  const totalStock = batches.reduce(
    (total, batch) => total + Number(batch.remainingQty || 0),
    0
  )

  const totalBatchCount = batches.length

  // Calculate stock for every active product
  const productStock = useMemo(() => {
    return activeProducts.map((product) => {
      const quantity = batches
        .filter((batch) => batch.productId === product.id)
        .reduce(
          (total, batch) => total + Number(batch.remainingQty || 0),
          0
        )

      return {
        ...product,
        quantity,
      }
    })
  }, [activeProducts, batches])

  // Determine product stock status
  function getStockStatus(product) {
    const threshold = Number(product.lowStockAlertQty ?? 20)

    if (product.quantity === 0) return 'out'
    if (product.quantity <= threshold) return 'low'

    return 'in'
  }

  // Stock summary counts
  const inStockCount = productStock.filter(
    (product) => getStockStatus(product) === 'in'
  ).length

  const lowStockCount = productStock.filter(
    (product) => getStockStatus(product) === 'low'
  ).length

  const outOfStockCount = productStock.filter(
    (product) => getStockStatus(product) === 'out'
  ).length

  // Filter and prioritize products
  const filteredStockProducts = useMemo(() => {
    const filtered = productStock.filter((product) => {
      return (
        stockFilter === 'all' ||
        getStockStatus(product) === stockFilter
      )
    })

    const priority = {
      out: 0,
      low: 1,
      in: 2,
    }

    return [...filtered].sort((a, b) => {
      return (
        priority[getStockStatus(a)] -
        priority[getStockStatus(b)]
      )
    })
  }, [productStock, stockFilter])

  // Show only 3 products initially
  const visibleStockProducts = showAllProducts
    ? filteredStockProducts
    : filteredStockProducts.slice(0, 3)

  const selectedProduct = useMemo(
    () =>
      selectedProductId
        ? productStock.find((item) => item.id === selectedProductId) || null
        : null,
    [productStock, selectedProductId],
  )

  // Selected product batch details
  const selectedProductBatches = selectedProduct
    ? batches.filter(
        (batch) => batch.productId === selectedProduct.id
      )
    : []

  // Purchase form calculations
  const purchasedQty = Number(form.purchasedQty)
  const totalPurchaseCost = Number(form.totalPurchaseCost)

  const calculatedUnitCost =
    purchasedQty > 0 && totalPurchaseCost >= 0
      ? totalPurchaseCost / purchasedQty
      : 0

  function handleChange(event) {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  function openAddForm() {
    setEditingBatchId(null)
    setForm({
      ...initialForm,
      productId: activeProducts[0]?.id || '',
      purchasedAt: new Date().toISOString().slice(0, 10),
    })

    setError('')
    setShowForm(true)
  }

  function openEditForm(batch) {
    setEditingBatchId(batch.id)
    setForm({
      productId: batch.productId || '',
      batchCode: batch.batchCode || '',
      purchasedQty: String(batch.purchasedQty ?? ''),
      totalPurchaseCost: String(batch.totalPurchaseCost ?? ''),
      purchasedAt: batch.purchasedAt
        ? new Date(batch.purchasedAt).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
    })
    setError('')
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setEditingBatchId(null)
    setForm(initialForm)
    setError('')
  }

  function handleSubmit(event) {
    event.preventDefault()
    setError('')

    try {
      const payload = {
        ...form,
        purchasedQty: Number(form.purchasedQty),
        totalPurchaseCost: Number(form.totalPurchaseCost),
        purchasedAt: form.purchasedAt
          ? new Date(`${form.purchasedAt}T00:00:00`).toISOString()
          : new Date().toISOString(),
      }

      if (editingBatchId) {
        updateBatch(businessId, editingBatchId, payload)
      } else {
        addBatch(businessId, payload)
      }

      loadInventory()
      closeForm()
    } catch (err) {
      setError(err.message || 'Could not save batch.')
    }
  }

  function openAdjustModal(batch) {
    setAdjustingBatch(batch)
    setAdjustQty(String(batch.remainingQty ?? 0))
    setAdjustReason('')
    setAdjustError('')
  }

  function closeAdjustModal() {
    setAdjustingBatch(null)
    setAdjustQty('')
    setAdjustReason('')
    setAdjustError('')
  }

  function handleAdjustSubmit(event) {
    event.preventDefault()
    setAdjustError('')

    try {
      adjustBatchStock(
        businessId,
        adjustingBatch.id,
        Number(adjustQty),
        adjustReason,
      )
      loadInventory()
      closeAdjustModal()
    } catch (err) {
      setAdjustError(err.message || 'Could not adjust stock.')
    }
  }

  function handleDeleteBatch(batch) {
    if (
      !window.confirm(
        `Delete batch "${batch.batchCode}"? This cannot be undone.`,
      )
    ) {
      return
    }

    try {
      deleteBatch(businessId, batch.id)
      loadInventory()
    } catch (err) {
      window.alert(err.message || 'Could not delete batch.')
    }
  }

  return (
    <section className="inventory-page">

      {/* Page Header */}
      <div className="inventory-heading">
        <div>
          <p className="inventory-eyebrow">STOCK MANAGEMENT</p>
          <h2>Inventory</h2>
          <p>Manage product stock and purchase batches.</p>
        </div>

        {canViewPurchaseCost && (
          <button
            type="button"
            className="inventory-add-button"
            onClick={openAddForm}
            disabled={activeProducts.length === 0}
          >
            + Add New Batch
          </button>
        )}
      </div>

      {/* Inventory Summary */}
      <div className="inventory-summary">
        <div className="inventory-summary-card">
          <span>Total Stock Units</span>
          <strong>{totalStock.toLocaleString()}</strong>
        </div>

        <div className="inventory-summary-card">
          <span>Total Batches</span>
          <strong>{totalBatchCount}</strong>
        </div>
      </div>

      {/* Product Stock Overview */}
      <div className="inventory-section">

        <div className="inventory-section-heading">
          <div>
            <h3>Product Stock Overview</h3>
            <p>Monitor your available product stock.</p>
          </div>

          <span>{productStock.length} products</span>
        </div>

        {/* Clickable Stock Summary */}
        <div className="inventory-stock-summary">

          <button
            type="button"
            className={`inventory-stock-summary-card stock-in ${
              stockFilter === 'in' ? 'selected' : ''
            }`}
            onClick={() => {
              setStockFilter('in')
              setShowAllProducts(true)
            }}
          >
            <span>In Stock</span>
            <strong>{inStockCount}</strong>
            <small>Healthy stock level</small>
          </button>

          <button
            type="button"
            className={`inventory-stock-summary-card stock-low ${
              stockFilter === 'low' ? 'selected' : ''
            }`}
            onClick={() => {
              setStockFilter('low')
              setShowAllProducts(true)
            }}
          >
            <span>Low Stock</span>
            <strong>{lowStockCount}</strong>
            <small>Reorder recommended</small>
          </button>

          <button
            type="button"
            className={`inventory-stock-summary-card stock-out ${
              stockFilter === 'out' ? 'selected' : ''
            }`}
            onClick={() => {
              setStockFilter('out')
              setShowAllProducts(true)
            }}
          >
            <span>Out of Stock</span>
            <strong>{outOfStockCount}</strong>
            <small>Stock unavailable</small>
          </button>

        </div>

        {/* Product List Heading */}
        <div className="inventory-stock-list-heading">
          <div>
            <h4>
              {stockFilter === 'all'
                ? 'All Products'
                : stockFilter === 'in'
                  ? 'In Stock Products'
                  : stockFilter === 'low'
                    ? 'Low Stock Products'
                    : 'Out of Stock Products'}
            </h4>

            <span>
              {filteredStockProducts.length} products found
            </span>
          </div>

          {stockFilter !== 'all' && (
            <button
              type="button"
              onClick={() => {
                setStockFilter('all')
                setShowAllProducts(false)
              }}
            >
              Clear Filter
            </button>
          )}
        </div>

        {/* Product Cards */}
        {filteredStockProducts.length === 0 ? (
          <div className="inventory-empty">
            No products found in this category.
          </div>
        ) : (
          <>
            <div className="inventory-stock-grid">

              {visibleStockProducts.map((product) => {
                const status = getStockStatus(product)

                return (
                  <button
                    type="button"
                    className="inventory-stock-card"
                    key={product.id}
                    onClick={() => setSelectedProductId(product.id)}
                  >
                    <div>
                      <strong>{product.name}</strong>
                      <span>SKU: {product.sku}</span>
                    </div>

                    <div className="inventory-stock-card-bottom">
                      <strong>
                        {product.quantity.toLocaleString()} {product.unit}
                      </strong>

                      <span
                        className={`inventory-stock-status ${
                          status === 'out'
                            ? 'is-out'
                            : status === 'low'
                              ? 'is-low'
                              : 'is-available'
                        }`}
                      >
                        {status === 'out'
                          ? 'Out of Stock'
                          : status === 'low'
                            ? 'Low Stock'
                            : 'In Stock'}
                      </span>
                    </div>

                    <small className="inventory-stock-card-hint">
                      Click to view batch details →
                    </small>
                  </button>
                )
              })}

            </div>

            {/* See All / Show Less */}
            {filteredStockProducts.length > 3 && (
              <div className="inventory-see-all-wrapper">
                <button
                  type="button"
                  className="inventory-see-all-button"
                  onClick={() => setShowAllProducts(!showAllProducts)}
                >
                  {showAllProducts ? 'Show Less' : 'See All Products'}
                  <span>
                    {showAllProducts ? '↑' : '→'}
                  </span>
                </button>
              </div>
            )}
          </>
        )}

      </div>

      {/* Product Batch Details Modal */}
      {selectedProduct && (
        <div
          className="inventory-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedProductId(null)
            }
          }}
        >
          <div
            className="inventory-modal inventory-product-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="stock-details-title"
          >
            <div className="inventory-modal-heading">
              <div>
                <h3 id="stock-details-title">
                  {selectedProduct.name}
                </h3>
                <p>SKU: {selectedProduct.sku}</p>
              </div>

              <button
                type="button"
                className="inventory-close-button"
                onClick={() => setSelectedProductId(null)}
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            <div className="inventory-product-stock-detail">
              <span>Available Stock</span>

              <strong>
                {selectedProduct.quantity.toLocaleString()} {selectedProduct.unit}
              </strong>

              <span>
                {getStockStatus(selectedProduct) === 'out'
                  ? 'Out of Stock'
                  : getStockStatus(selectedProduct) === 'low'
                    ? 'Low Stock'
                    : 'In Stock'}
              </span>
            </div>

            <h4>Purchase Batch Details</h4>

            {selectedProductBatches.length === 0 ? (
              <div className="inventory-empty">
                No purchase batches found.
              </div>
            ) : (
              <div className="inventory-product-batch-list">
                {selectedProductBatches.map((batch) => (
                  <div
                    className="inventory-product-batch-item"
                    key={batch.id}
                  >
                    <div>
                      <strong>{batch.batchCode}</strong>
                      <span>
                        Purchased: {batch.purchasedQty}
                      </span>
                    </div>

                    <div>
                      <strong>
                        {batch.remainingQty} Remaining
                      </strong>

                      <span>
                        {batch.purchasedAt
                          ? new Date(batch.purchasedAt).toLocaleDateString()
                          : '—'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Purchase Batches */}
      <div className="inventory-section">

        <div className="inventory-section-heading">
          <div>
            <h3>Purchase Batches</h3>
            <p>Track stock by individual purchase batch.</p>
          </div>

          <span>{filteredBatches.length} batches</span>
        </div>

        <div className="inventory-toolbar">
          <input
            type="search"
            placeholder="Search product, SKU or batch code..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search batches"
          />
        </div>

        {filteredBatches.length === 0 ? (
          <div className="inventory-empty">
            <span>📦</span>
            <h3>No batches found</h3>
            <p>
              {batches.length === 0
                ? 'Add your first purchase batch to manage stock.'
                : 'Try another search term.'}
            </p>
          </div>
        ) : (
          <div className="inventory-table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Batch Code</th>
                  <th>Purchased Qty</th>
                  <th>Remaining Qty</th>
                  {canViewPurchaseCost && <th>Total Cost</th>}
                  {canViewPurchaseCost && <th>Unit Cost</th>}
                  <th>Purchase Date</th>
                  {canViewPurchaseCost && <th>Actions</th>}
                </tr>
              </thead>

              <tbody>
                {filteredBatches.map((batch) => (
                  <tr key={batch.id}>
                    <td data-label="Product">
                      <strong>{batch.productName}</strong>
                      <span>{batch.sku}</span>
                    </td>

                    <td data-label="Batch Code">
                      {batch.batchCode}
                    </td>

                    <td data-label="Purchased Qty">
                      {batch.purchasedQty}
                    </td>

                    <td data-label="Remaining Qty">
                      <strong>{batch.remainingQty}</strong>
                    </td>

                    {canViewPurchaseCost && (
                      <td data-label="Total Cost">
                        ৳{Number(batch.totalPurchaseCost).toFixed(2)}
                      </td>
                    )}

                    {canViewPurchaseCost && (
                      <td data-label="Unit Cost">
                        ৳{Number(batch.unitCost).toFixed(2)}
                      </td>
                    )}

                    <td data-label="Purchase Date">
                      {batch.purchasedAt
                        ? new Date(batch.purchasedAt).toLocaleDateString()
                        : '—'}
                    </td>

                    {canViewPurchaseCost && (
                      <td data-label="Actions">
                        <div className="inventory-row-actions">
                          <button
                            type="button"
                            onClick={() => openAdjustModal(batch)}
                          >
                            Adjust
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditForm(batch)}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="danger"
                            onClick={() => handleDeleteBatch(batch)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </div>

      {/* Add / Edit Batch Modal */}
      {showForm && (
        <div
          className="inventory-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm()
          }}
        >
          <div
            className="inventory-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inventory-form-title"
          >
            <div className="inventory-modal-heading">
              <div>
                <h3 id="inventory-form-title">
                  {editingBatchId ? 'Edit Purchase Batch' : 'Add Purchase Batch'}
                </h3>
                <p>
                  {editingBatchId
                    ? 'Update batch details and purchase cost.'
                    : 'Enter the details of your stock purchase.'}
                </p>
              </div>

              <button
                type="button"
                className="inventory-close-button"
                onClick={closeForm}
                aria-label="Close form"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="inventory-form-grid">

                <label>
                  Select Product *
                  <select
                    name="productId"
                    value={form.productId}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Choose a product</option>

                    {activeProducts.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} ({product.sku})
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Batch Code *
                  <input
                    name="batchCode"
                    value={form.batchCode}
                    onChange={handleChange}
                    placeholder="e.g. TSH-2026-001"
                    required
                  />
                </label>

                <label>
                  Purchased Quantity *
                  <input
                    name="purchasedQty"
                    type="number"
                    min="1"
                    step="1"
                    value={form.purchasedQty}
                    onChange={handleChange}
                    placeholder="e.g. 100"
                    required
                  />
                </label>

                <label>
                  Total Purchase Cost (৳) *
                  <input
                    name="totalPurchaseCost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.totalPurchaseCost}
                    onChange={handleChange}
                    placeholder="e.g. 10000"
                    required
                  />
                </label>

                <label>
                  Purchase Date *
                  <input
                    name="purchasedAt"
                    type="date"
                    value={form.purchasedAt}
                    onChange={handleChange}
                    required
                  />
                </label>

              </div>

              <div className="inventory-cost-preview">
                <span>Calculated Unit Cost</span>

                <strong>
                  ৳{calculatedUnitCost.toFixed(2)}
                </strong>

                <small>
                  Total Purchase Cost ÷ Purchased Quantity
                </small>
              </div>

              {error && (
                <p className="inventory-form-error" role="alert">
                  {error}
                </p>
              )}

              <div className="inventory-form-actions">
                <button
                  type="button"
                  className="inventory-cancel-button"
                  onClick={closeForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="inventory-add-button"
                >
                  {editingBatchId ? 'Update Batch' : 'Save Batch'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {adjustingBatch && (
        <div
          className="inventory-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeAdjustModal()
          }}
        >
          <div
            className="inventory-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inventory-adjust-title"
          >
            <div className="inventory-modal-heading">
              <div>
                <h3 id="inventory-adjust-title">
                  Adjust Stock · {adjustingBatch.batchCode}
                </h3>
                <p>
                  {adjustingBatch.productName} · Current remaining:{' '}
                  <strong>{adjustingBatch.remainingQty}</strong>
                </p>
              </div>

              <button
                type="button"
                className="inventory-close-button"
                onClick={closeAdjustModal}
                aria-label="Close stock adjustment"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit}>
              <div className="inventory-form-grid">
                <label>
                  New Remaining Quantity *
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={adjustQty}
                    onChange={(event) => setAdjustQty(event.target.value)}
                    required
                  />
                </label>

                <label>
                  Adjustment Reason
                  <input
                    type="text"
                    value={adjustReason}
                    onChange={(event) => setAdjustReason(event.target.value)}
                    placeholder="e.g. Damaged items, physical recount"
                  />
                </label>
              </div>

              {adjustError && (
                <p className="inventory-form-error" role="alert">
                  {adjustError}
                </p>
              )}

              <div className="inventory-form-actions">
                <button
                  type="button"
                  className="inventory-cancel-button"
                  onClick={closeAdjustModal}
                >
                  Cancel
                </button>

                <button type="submit" className="inventory-add-button">
                  Save Adjustment
                </button>
              </div>
            </form>

            {adjustingBatch.adjustments?.length > 0 && (
              <div className="inventory-batch-history">
                <h4>Adjustment History</h4>
                <ul>
                  {adjustingBatch.adjustments.map((entry) => (
                    <li key={entry.id}>
                      <div>
                        <strong>
                          {entry.previousQty} → {entry.newQty} (
                          {entry.delta >= 0 ? `+${entry.delta}` : entry.delta})
                        </strong>
                        <span>{entry.reason}</span>
                      </div>
                      <small>
                        {new Date(entry.adjustedAt).toLocaleString()}
                      </small>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

    </section>
  )
}
