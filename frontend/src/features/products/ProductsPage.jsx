
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useBusiness } from '../../contexts/BusinessContext'
import {
  getProducts,
  addProduct,
  updateProduct,
  archiveProduct,
} from './productStorage'
import './ProductsPage.css'

const initialForm = {
  name: '',
  sku: '',
  category: '',
  sellingPrice: '',
  unit: 'Piece',
  lowStockAlertQty: 5,
  imageUrl: '',
}

const units = ['Piece', 'KG', 'Gram', 'Liter', 'Pack', 'Box', 'Dozen']

// Compress uploaded images before saving them in LocalStorage
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => {
      const image = new Image()

      image.onload = () => {
        const maxSize = 900
        const scale = Math.min(
          1,
          maxSize / Math.max(image.width, image.height),
        )

        const canvas = document.createElement('canvas')
        canvas.width = Math.round(image.width * scale)
        canvas.height = Math.round(image.height * scale)

        const context = canvas.getContext('2d')
        context.drawImage(image, 0, 0, canvas.width, canvas.height)

        resolve(canvas.toDataURL('image/jpeg', 0.78))
      }

      image.onerror = () => reject(new Error('Could not load this image.'))
      image.src = reader.result
    }

    reader.onerror = () => reject(new Error('Could not read this image.'))
    reader.readAsDataURL(file)
  })
}

export default function ProductsPage() {
  const { businessId } = useBusiness()

  const [products, setProducts] = useState(() => getProducts(businessId))
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('Active')

  const [showForm, setShowForm] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)

  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')
  const [imageLoading, setImageLoading] = useState(false)

  const loadProducts = useCallback(() => {
    setProducts(getProducts(businessId))
  }, [businessId])

  useEffect(() => {
    const handleUpdate = () => loadProducts()

    window.addEventListener('npulse-products-updated', handleUpdate)

    return () => {
      window.removeEventListener('npulse-products-updated', handleUpdate)
    }
  }, [loadProducts])

  const activeCount = products.filter(
    (product) => product.status === 'Active',
  ).length

  const archivedCount = products.length - activeCount

  const categories = useMemo(() => {
    return [
      'All',
      ...new Set(
        products.map((product) => product.category).filter(Boolean),
      ),
    ]
  }, [products])

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch =
        (product.name || '').toLowerCase().includes(search.toLowerCase()) ||
        (product.sku || '').toLowerCase().includes(search.toLowerCase())

      const matchesCategory =
        categoryFilter === 'All' || product.category === categoryFilter

      const matchesStatus =
  statusFilter === 'All' ||
  (statusFilter === 'Active' && product.status === 'Active') ||
  (statusFilter === 'Archived' && product.status !== 'Active')

      return matchesSearch && matchesCategory && matchesStatus
    })
  }, [products, search, categoryFilter, statusFilter])

  function openAddForm() {
    setEditingId(null)
    setForm(initialForm)
    setError('')
    setShowForm(true)
  }

  function openEditForm(product) {
    setEditingId(product.id)
    setForm({
      name: product.name || '',
      sku: product.sku || '',
      category: product.category || '',
      sellingPrice: String(product.sellingPrice ?? ''),
      unit: product.unit || 'Piece',
      lowStockAlertQty: product.lowStockAlertQty ?? 5,
      imageUrl: product.imageUrl || '',
    })
    setError('')
    setShowDetails(false)
    setShowForm(true)
  }

  function handleChange(event) {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  async function handleImageChange(event) {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.')
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('Image size must be less than 10 MB.')
      return
    }

    setImageLoading(true)
    setError('')

    try {
      const imageUrl = await compressImage(file)

      setForm((previous) => ({
        ...previous,
        imageUrl,
      }))
    } catch (err) {
      setError(err.message || 'Could not upload image.')
    } finally {
      setImageLoading(false)
      event.target.value = ''
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (imageLoading) {
      setError('Please wait until image processing is complete.')
      return
    }

    try {
      const payload = {
        ...form,
        sellingPrice: Number(form.sellingPrice),
        lowStockAlertQty: Number(form.lowStockAlertQty),
      }

      if (editingId) {
        updateProduct(businessId, editingId, payload)
      } else {
        addProduct(businessId, payload)
      }

      loadProducts()
      setShowForm(false)
      setForm(initialForm)
      setEditingId(null)
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    }
  }

  function handleArchive(product) {
    const confirmed = window.confirm(
      `Are you sure you want to archive "${product.name}"?`,
    )

    if (!confirmed) return

    try {
      const updatedProduct = archiveProduct(businessId, product.id)

      // Update the UI immediately with the returned product
      setProducts((previous) =>
        previous.map((item) =>
          item.id === updatedProduct.id ? updatedProduct : item,
        ),
      )

      setShowDetails(false)
    } catch (err) {
      window.alert(err.message || 'Could not archive product.')
    }
  }

  function handleRestore(product) {
    const confirmed = window.confirm(
      `Restore "${product.name}" to Active Products?`,
    )

    if (!confirmed) return

    try {
      const updatedProduct = updateProduct(businessId, product.id, {
        status: 'Active',
      })

      setProducts((previous) =>
        previous.map((item) =>
          item.id === updatedProduct.id ? updatedProduct : item,
        ),
      )

      setShowDetails(false)
    } catch (err) {
      window.alert(err.message || 'Could not restore product.')
    }
  }

  function closeForm() {
    setShowForm(false)
    setError('')
    setImageLoading(false)
  }

  return (
    <section className="products-page">
      <div className="products-heading">
        <div>
          <p className="products-eyebrow">PRODUCT MANAGEMENT</p>
          <h2>Products</h2>
          <p>Manage your business product catalog.</p>
        </div>

        <button
          className="products-add-button"
          type="button"
          onClick={openAddForm}
        >
          + Add Product
        </button>
      </div>

      {/* Summary */}
      <div className="products-summary">
        <div className="product-summary-card">
          <span>Total Products</span>
          <strong>{products.length}</strong>
        </div>

        <div className="product-summary-card">
          <span>Active Products</span>
          <strong>{activeCount}</strong>
        </div>

        <div className="product-summary-card">
          <span>Archived Products</span>
          <strong>{archivedCount}</strong>
        </div>
      </div>

      {/* Filters */}
      <div className="products-toolbar">
        <input
          type="search"
          placeholder="Search product name or SKU..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search products"
        />

        <select
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
          aria-label="Filter by category"
        >
          {categories.map((category) => (
            <option key={category} value={category}>
              {category === 'All' ? 'All Categories' : category}
            </option>
          ))}
        </select>
      </div>

      {/* Status tabs */}
      <div className="product-status-tabs">
        {['Active', 'Archived', 'All'].map((status) => (
          <button
            key={status}
            type="button"
            className={statusFilter === status ? 'is-selected' : ''}
            onClick={() => setStatusFilter(status)}
          >
            {status}
            <span>
              {status === 'Active'
                ? activeCount
                : status === 'Archived'
                  ? archivedCount
                  : products.length}
            </span>
          </button>
        ))}
      </div>

      {/* Add / Edit Product Modal */}
      {showForm && (
        <div
          className="product-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm()
          }}
        >
          <div
            className="product-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-form-title"
          >
            <div className="product-modal-heading">
              <div>
                <h3 id="product-form-title">
                  {editingId ? 'Edit Product' : 'Add New Product'}
                </h3>
                <p>Enter the product information below.</p>
              </div>

              <button
                type="button"
                className="product-close-button"
                onClick={closeForm}
                aria-label="Close form"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {/* Image upload */}
              <div className="product-image-upload">
                <div className="product-image-preview">
                  {form.imageUrl ? (
                    <img src={form.imageUrl} alt="Product preview" />
                  ) : (
                    <span>📦</span>
                  )}
                </div>

                <div className="product-image-upload-info">
                  <strong>Product Image</strong>
                  <p>Optional. JPG, PNG or WebP. Maximum 10 MB.</p>

                  <label className="product-image-upload-button">
                    {imageLoading ? 'Processing...' : 'Upload Image'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      disabled={imageLoading}
                    />
                  </label>

                  {form.imageUrl && (
                    <button
                      type="button"
                      className="product-remove-image"
                      onClick={() =>
                        setForm((previous) => ({
                          ...previous,
                          imageUrl: '',
                        }))
                      }
                    >
                      Remove Image
                    </button>
                  )}
                </div>
              </div>

              <div className="product-form-grid">
                <label>
                  Product Name *
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="e.g. T-Shirt"
                    required
                  />
                </label>

                <label>
                  SKU / Product Code *
                  <input
                    name="sku"
                    value={form.sku}
                    onChange={handleChange}
                    placeholder="e.g. TS-001"
                    required
                  />
                </label>

                <label>
                  Category
                  <input
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    placeholder="e.g. Clothing"
                  />
                </label>

                <label>
                  Selling Price (৳) *
                  <input
                    name="sellingPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.sellingPrice}
                    onChange={handleChange}
                    placeholder="350"
                    required
                  />
                </label>

                <label>
                  Unit
                  <select
                    name="unit"
                    value={form.unit}
                    onChange={handleChange}
                  >
                    {units.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Low Stock Alert Quantity
                  <input
                    name="lowStockAlertQty"
                    type="number"
                    min="0"
                    step="1"
                    value={form.lowStockAlertQty}
                    onChange={handleChange}
                  />
                </label>
              </div>

              {error && (
                <p className="product-form-error" role="alert">
                  {error}
                </p>
              )}

              <div className="product-form-actions">
                <button
                  type="button"
                  className="product-cancel-button"
                  onClick={closeForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="products-add-button"
                  disabled={imageLoading}
                >
                  {editingId ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Details Modal */}
      {showDetails && selectedProduct && (
        <div
          className="product-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowDetails(false)
          }}
        >
          <div
            className="product-modal product-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-details-title"
          >
            <div className="product-modal-heading">
              <div>
                <h3 id="product-details-title">Product Details</h3>
                <p>Complete product information.</p>
              </div>

              <button
                type="button"
                className="product-close-button"
                onClick={() => setShowDetails(false)}
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            <div className="product-details-image">
              {selectedProduct.imageUrl ? (
                <img
                  src={selectedProduct.imageUrl}
                  alt={selectedProduct.name}
                />
              ) : (
                <span>📦</span>
              )}
            </div>

            <h2 className="product-details-name">
              {selectedProduct.name}
            </h2>

            <span
              className={`product-status ${
                selectedProduct.status === 'Active'
                  ? 'is-active'
                  : 'is-inactive'
              }`}
            >
              {selectedProduct.status}
            </span>

            <div className="product-details-grid">
              <div>
                <span>SKU / Product Code</span>
                <strong>{selectedProduct.sku}</strong>
              </div>

              <div>
                <span>Category</span>
                <strong>{selectedProduct.category || 'Uncategorized'}</strong>
              </div>

              <div>
                <span>Selling Price</span>
                <strong>
                  ৳{Number(selectedProduct.sellingPrice).toFixed(2)}
                </strong>
              </div>

              <div>
                <span>Unit</span>
                <strong>{selectedProduct.unit}</strong>
              </div>

              <div>
                <span>Low Stock Alert</span>
                <strong>{selectedProduct.lowStockAlertQty} units</strong>
              </div>
            </div>

            <p className="product-details-note">
              Purchase cost and current stock are managed separately through
              Inventory Batches.
            </p>

            <div className="product-form-actions">
              {selectedProduct.status === 'Active' ? (
                <button
                  type="button"
                  className="product-cancel-button archive-action"
                  onClick={() => handleArchive(selectedProduct)}
                >
                  Archive
                </button>
              ) : (
                <button
                  type="button"
                  className="product-cancel-button"
                  onClick={() => handleRestore(selectedProduct)}
                >
                  Restore Product
                </button>
              )}

              <button
                type="button"
                className="products-add-button"
                onClick={() => openEditForm(selectedProduct)}
              >
                Edit Product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Cards */}
      <div className="products-table-card">
        <div className="products-table-heading">
          <h3>Product Catalog</h3>
          <span>{filteredProducts.length} products</span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="products-empty">
            <span className="products-empty-icon">📦</span>
            <h3>No products found</h3>
            <p>
              {products.length === 0
                ? 'Add your first product to get started.'
                : 'Try changing your search or filters.'}
            </p>

            {products.length === 0 && (
              <button
                className="products-add-button"
                type="button"
                onClick={openAddForm}
              >
                + Add First Product
              </button>
            )}
          </div>
        ) : (
          <div className="product-card-grid">
            {filteredProducts.map((product) => (
              <article
                className="product-card"
                key={product.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSelectedProduct(product)
                  setShowDetails(true)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    setSelectedProduct(product)
                    setShowDetails(true)
                  }
                }}
              >
                <div className="product-card-image">
                  {product.imageUrl ? (
                    <img src={product.imageUrl} alt={product.name} />
                  ) : (
                    <span className="product-image-placeholder">📦</span>
                  )}

                  <span
                    className={`product-status ${
                      product.status === 'Active'
                        ? 'is-active'
                        : 'is-inactive'
                    }`}
                  >
                    {product.status}
                  </span>
                </div>

                <div className="product-card-content">
                  <p className="product-card-category">
                    {product.category || 'Uncategorized'}
                  </p>

                  <h3>{product.name}</h3>

                  <p className="product-card-sku">
                    SKU: {product.sku}
                  </p>

                  <div className="product-card-footer">
                    <strong>
                      ৳{Number(product.sellingPrice).toFixed(2)}
                    </strong>
                    <span> / {product.unit}</span>
                  </div>

                  <div className="product-card-actions">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        openEditForm(product)
                      }}
                    >
                      Edit
                    </button>

                    {product.status === 'Active' ? (
                      <button
                        type="button"
                        className="archive-action"
                        onClick={(event) => {
                          event.stopPropagation()
                          handleArchive(product)
                        }}
                      >
                        Archive
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation()
                          handleRestore(product)
                        }}
                      >
                        Restore
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
