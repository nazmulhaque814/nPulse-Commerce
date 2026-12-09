
import { useEffect, useMemo, useState } from 'react'
import { useBusiness } from '../contexts/BusinessContext'
import { pushToBackend } from '../services/cloudSync'
import { getProducts } from '../features/products/productStorage.js'
import {
  getBatches,
  deductBatchStock,
  restoreBatchStock,
} from '../features/inventory/batchStorage.js'
import { getEmployees } from '../features/employees/employeeStorage.js'
import OrderPhotos from '../features/orders/OrderPhotos.jsx'
import OrderOperationsModal from '../features/orders/OrderOperationsModal.jsx'
import {
  saveOrderPhotos,
  getOrderPhotos,
  deleteOrderPhotos,
} from '../features/orders/orderStorage.js'
import './OrdersPage.css'

const initialOrders = [
  { id: 'NP-1001', customer: 'Rahim Ahmed', email: 'rahim@example.com', phone: '01712345678', product: 'T-Shirt', date: '22 Oct 2026', amount: 4850, items: 3, status: 'Completed', photoIds: [] },
  { id: 'NP-1002', customer: 'Nusrat Jahan', email: 'nusrat@example.com', phone: '01812345678', product: 'Shirt', date: '22 Oct 2026', amount: 2750, items: 2, status: 'Processing', photoIds: [] },
  { id: 'NP-1003', customer: 'Sakib Hasan', email: 'sakib@example.com', phone: '01912345678', product: 'Shoes', date: '21 Oct 2026', amount: 8200, items: 5, status: 'Pending', photoIds: [] },
  { id: 'NP-1004', customer: 'Ayesha Rahman', email: 'ayesha@example.com', phone: '01612345678', product: 'Bag', date: '21 Oct 2026', amount: 1450, items: 1, status: 'Cancelled', photoIds: [] },
  { id: 'NP-1005', customer: 'Tanvir Hossain', email: 'tanvir@example.com', phone: '01512345678', product: 'Jeans', date: '20 Oct 2026', amount: 6300, items: 4, status: 'Completed', photoIds: [] },
  { id: 'NP-1006', customer: 'Farhan Kabir', email: 'farhan@example.com', phone: '01722345678', product: 'Polo Shirt', date: '19 Oct 2026', amount: 3900, items: 2, status: 'Processing', photoIds: [] },
  { id: 'NP-1007', customer: 'Mim Akter', email: 'mim@example.com', phone: '01822345678', product: 'Scarf', date: '18 Oct 2026', amount: 2150, items: 1, status: 'Pending', photoIds: [] },
  { id: 'NP-1008', customer: 'Imran Hossain', email: 'imran@example.com', phone: '01922345678', product: 'Sneakers', date: '17 Oct 2026', amount: 5600, items: 3, status: 'Completed', photoIds: [] },
]

const ORDER_STATUSES = [
  'Pending',
  'Processing',
  'Submitted to Courier',
  'Completed',
  'Cancelled',
]

const ACTION_TAGS = [
  'আজ পাঠাতে হবে',
  'সময়সীমা পার হয়েছে',
  'প্যাকিং আটকে আছে',
  'পণ্য সংগ্রহের অপেক্ষায়',
  'ক্রেতার সঙ্গে যোগাযোগ প্রয়োজন',
]

const statuses = ['All Statuses', ...ORDER_STATUSES]
const ORDERS_KEY = 'npulse-orders'
const TRASH_KEY = 'npulse-orders-trash'

function isOrderLate(order) {
  if (
    !order?.deadline ||
    order.status === 'Completed' ||
    order.status === 'Cancelled'
  ) {
    return false
  }
  const deadlineTime = new Date(order.deadline).getTime()
  return Number.isFinite(deadlineTime) && Date.now() > deadlineTime
}

const emptyForm = {
  customer: '',
  phone: '',
  email: '',
  productId: '',
  batchId: '',
  product: '',
  quantity: '1',
  price: '',
  costPrice: '',
  paidAmount: '',
  status: 'Pending',
  priority: 'Normal',
  deadline: '',
  actionTag: '',
  moderatorName: '',
  packingStaffName: '',
}

function readStored(key, fallback) {
  try {
    const stored = localStorage.getItem(key)
    return stored ? JSON.parse(stored) : fallback
  } catch {
    return fallback
  }
}

function formatCurrency(amount) {
  return `৳${Number(amount || 0).toLocaleString('en-BD')}`
}

function OrderStatus({ status }) {
  const safeStatus = status || 'Pending'
  const statusClass = safeStatus
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

  return (
    <span className={`orders-page-status status-${statusClass}`}>
      <span className="orders-status-dot" />
      {safeStatus}
    </span>
  )
}

function OrdersPage() {
  const { businessId, canViewPurchaseCost } = useBusiness()

  const [orders, setOrders] = useState(() =>
    readStored(ORDERS_KEY, initialOrders),
  )
  const [trash, setTrash] = useState(() =>
    readStored(TRASH_KEY, []),
  )
  const [products, setProducts] = useState(() => getProducts(businessId))
  const [batches, setBatches] = useState(() => getBatches(businessId))
  const [employees, setEmployees] = useState(() => getEmployees(businessId))
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All Statuses')
  const [opsFilter, setOpsFilter] = useState('All')
  const [dateFilter, setDateFilter] = useState('All Dates')
  const [formOpen, setFormOpen] = useState(false)
  const [editingOrderId, setEditingOrderId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [orderPhotos, setOrderPhotos] = useState([])
  const [showTrash, setShowTrash] = useState(false)
  const [gallery, setGallery] = useState(null)
  const [galleryPhotos, setGalleryPhotos] = useState([])
  const [opsOrderId, setOpsOrderId] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const refreshInventory = () => {
      setProducts(getProducts(businessId))
      setBatches(getBatches(businessId))
      setEmployees(getEmployees(businessId))
    }

    refreshInventory()
    window.addEventListener('npulse-products-updated', refreshInventory)
    window.addEventListener('npulse-batches-updated', refreshInventory)
    window.addEventListener('npulse-employees-updated', refreshInventory)

    return () => {
      window.removeEventListener('npulse-products-updated', refreshInventory)
      window.removeEventListener('npulse-batches-updated', refreshInventory)
      window.removeEventListener('npulse-employees-updated', refreshInventory)
    }
  }, [businessId])

  const activeProducts = useMemo(
    () => products.filter((product) => product.status === 'Active'),
    [products],
  )

  const productBatches = useMemo(() => {
    if (!form.productId) return []
    return batches.filter((batch) => batch.productId === form.productId)
  }, [batches, form.productId])

  const selectedBatch = useMemo(() => {
    if (!form.batchId) return null
    return batches.find((batch) => batch.id === form.batchId) || null
  }, [batches, form.batchId])

  useEffect(() => {
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders))
  }, [orders])

  useEffect(() => {
    localStorage.setItem(TRASH_KEY, JSON.stringify(trash))
  }, [trash])

  useEffect(() => {
    return () => {
      galleryPhotos.forEach((photo) => URL.revokeObjectURL(photo.url))
    }
  }, [galleryPhotos])

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase()
    const now = new Date()
    const todayStr = now.toDateString()
    const yesterday = new Date(now)
    yesterday.setDate(now.getDate() - 1)
    const yesterdayStr = yesterday.toDateString()

    const list = orders.filter((order) => {
      const matchesSearch =
        (order.id || '').toLowerCase().includes(query) ||
        (order.customer || '').toLowerCase().includes(query) ||
        (order.email || '').toLowerCase().includes(query) ||
        (order.phone || '').includes(query)

      const matchesStatus =
        statusFilter === 'All Statuses' ||
        order.status === statusFilter

      const matchesOps =
        opsFilter === 'All' ||
        (opsFilter === 'Urgent' && order.priority === 'Urgent') ||
        (opsFilter === 'Late' && isOrderLate(order)) ||
        (opsFilter === 'OpenIssues' &&
          (order.issues || []).some((i) => i.status === 'Open')) ||
        order.actionTag === opsFilter

      let matchesDate = true
      if (dateFilter !== 'All Dates') {
        const orderDate = new Date(order.createdAt || order.date || '')
        if (Number.isNaN(orderDate.getTime())) {
          matchesDate = false
        } else if (dateFilter === 'Today') {
          matchesDate = orderDate.toDateString() === todayStr
        } else if (dateFilter === 'Yesterday') {
          matchesDate = orderDate.toDateString() === yesterdayStr
        } else if (dateFilter === 'This Month') {
          matchesDate =
            orderDate.getMonth() === now.getMonth() &&
            orderDate.getFullYear() === now.getFullYear()
        }
      }

      return matchesSearch && matchesStatus && matchesOps && matchesDate
    })

    return [...list].sort((a, b) => {
      const timeA = new Date(a.createdAt || a.date || 0).getTime() || 0
      const timeB = new Date(b.createdAt || b.date || 0).getTime() || 0
      if (timeB !== timeA) return timeB - timeA
      const numA = Number(String(a.id || '').replace('NP-', '')) || 0
      const numB = Number(String(b.id || '').replace('NP-', '')) || 0
      return numB - numA
    })
  }, [orders, search, statusFilter, opsFilter, dateFilter])

  const totalOrders = orders.length
  const pendingOrders = orders.filter(
    (order) => order.status === 'Pending',
  ).length
  const completedOrders = orders.filter(
    (order) => order.status === 'Completed',
  ).length

  // Sales are counted only for Completed orders.
  const totalRevenue = orders
    .filter((order) => order.status === 'Completed')
    .reduce((sum, order) => sum + Number(order.amount || 0), 0)

  function updateForm(event) {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))

    setFormError('')
  }

  function handleProductSelect(event) {
    const productId = event.target.value
    const product = products.find((item) => item.id === productId)

    if (!product) {
      setForm((previous) => ({
        ...previous,
        productId: '',
        batchId: '',
        product: '',
        price: '',
        costPrice: '',
      }))
      setFormError('')
      return
    }

    const availableBatches = batches.filter(
      (batch) =>
        batch.productId === product.id && Number(batch.remainingQty) > 0,
    )
    const defaultBatch = availableBatches[0] || null

    setForm((previous) => ({
      ...previous,
      productId: product.id,
      product: product.name,
      price: String(product.sellingPrice ?? ''),
      batchId: defaultBatch ? defaultBatch.id : '',
      costPrice: defaultBatch ? String(defaultBatch.unitCost ?? '') : '',
    }))
    setFormError('')
  }

  function handleBatchSelect(event) {
    const batchId = event.target.value
    const batch = batches.find((item) => item.id === batchId)

    setForm((previous) => ({
      ...previous,
      batchId,
      costPrice: batch ? String(batch.unitCost ?? '') : '',
    }))
    setFormError('')
  }

  function openForm() {
    setEditingOrderId(null)
    setForm({ ...emptyForm })
    setOrderPhotos([])
    setFormError('')
    setFormOpen(true)
  }

  function openEditForm(order) {
    if (showTrash) return

    setEditingOrderId(order.id)

    setForm({
      customer: order.customer || '',
      phone: order.phone || '',
      email:
        order.email === 'No email provided'
          ? ''
          : order.email || '',
      productId: order.productId || '',
      batchId: order.batchId || '',
      product: order.product || '',
      quantity: String(order.items || 1),
      price: String(
        order.items
          ? Number(order.amount || 0) / Number(order.items)
          : Number(order.amount || 0),
      ),
      costPrice:
        order.unitCostSnapshot != null
          ? String(order.unitCostSnapshot)
          : order.costPrice == null
            ? ''
            : String(order.costPrice),
      paidAmount:
        order.paidAmount == null ? '' : String(order.paidAmount),
      status: ORDER_STATUSES.includes(order.status)
        ? order.status
        : 'Pending',
      priority: order.priority || 'Normal',
      deadline: order.deadline || '',
      actionTag: order.actionTag || '',
      moderatorName: order.moderatorName || '',
      packingStaffName: order.packingStaffName || '',
    })

    setOrderPhotos([])
    setFormError('')
    setFormOpen(true)
  }

  function closeForm() {
    if (busy) return

    setFormOpen(false)
    setEditingOrderId(null)
    setOrderPhotos([])
    setFormError('')
  }

  function updateOrderStatus(orderId, newStatus) {
    const targetOrder = orders.find((order) => order.id === orderId)
    if (!targetOrder || targetOrder.status === newStatus) return

    if (targetOrder.batchId) {
      const wasCancelled = targetOrder.status === 'Cancelled'
      const willBeCancelled = newStatus === 'Cancelled'

      try {
        if (!wasCancelled && willBeCancelled) {
          restoreBatchStock(businessId, targetOrder.batchId, targetOrder.items)
        } else if (wasCancelled && !willBeCancelled) {
          deductBatchStock(businessId, targetOrder.batchId, targetOrder.items)
        }
      } catch (err) {
        window.alert(err.message || 'Could not update stock for this status.')
        return
      }
    }

    setOrders((previous) =>
      previous.map((order) =>
        order.id === orderId
          ? {
              ...order,
              status: newStatus,
              packedAt:
                (newStatus === 'Submitted to Courier' ||
                  newStatus === 'Completed') &&
                !order.packedAt
                  ? new Date().toISOString()
                  : order.packedAt,
            }
          : order,
      ),
    )

    if (targetOrder.dbId) {
      pushToBackend(`/orders/${targetOrder.dbId}/status`, 'PATCH', {
        status: newStatus,
      })
    }

    window.dispatchEvent(new Event('npulse-orders-updated'))
  }

  function saveOrderOperations(orderId, patch) {
    const targetOrder = orders.find((order) => order.id === orderId)
    setOrders((previous) =>
      previous.map((order) =>
        order.id === orderId ? { ...order, ...patch } : order,
      ),
    )
    if (targetOrder?.dbId) {
      pushToBackend(`/orders/${targetOrder.dbId}/operations`, 'PATCH', patch)
    }
    window.dispatchEvent(new Event('npulse-orders-updated'))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const quantity = Number(form.quantity)
    const price = Number(form.price)

    if (
      !form.customer.trim() ||
      !form.phone.trim() ||
      !form.product.trim() ||
      !form.quantity ||
      !form.price.trim()
    ) {
      setFormError('Please fill in all required fields.')
      return
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      setFormError('Quantity must be a whole number greater than zero.')
      return
    }

    if (!Number.isFinite(price) || price <= 0) {
      setFormError('Price must be greater than zero.')
      return
    }

    const existingOrder = editingOrderId
      ? orders.find((order) => order.id === editingOrderId)
      : null

    if (editingOrderId && !existingOrder) {
      setFormError('This order could not be found. Please reopen it.')
      return
    }

    if (activeProducts.length > 0 && !existingOrder && !form.batchId) {
      setFormError('Please select a purchase batch for this product.')
      return
    }

    if (form.productId && !form.batchId) {
      setFormError('Please select a purchase batch.')
      return
    }

    const orderTotal = quantity * price
    const nextBatch = form.batchId
      ? batches.find((item) => item.id === form.batchId)
      : null

    if (form.batchId && !nextBatch) {
      setFormError('Selected batch could not be found.')
      return
    }

    // Validate stock availability before saving
    const wasActiveBatchOrder =
      existingOrder &&
      existingOrder.status !== 'Cancelled' &&
      Boolean(existingOrder.batchId)
    const willBeActiveBatchOrder =
      form.status !== 'Cancelled' && Boolean(form.batchId)

    if (willBeActiveBatchOrder && nextBatch) {
      const sameBatch =
        wasActiveBatchOrder && existingOrder.batchId === form.batchId
      const effectiveAvailable = sameBatch
        ? Number(nextBatch.remainingQty || 0) + Number(existingOrder.items || 0)
        : Number(nextBatch.remainingQty || 0)

      if (quantity > effectiveAvailable) {
        setFormError(
          `Insufficient stock in batch ${nextBatch.batchCode}. Only ${effectiveAvailable} available.`,
        )
        return
      }
    }

    // Unknown historic costs remain blank/null, not assumed to be zero.
    let costPrice =
      form.costPrice.trim() === ''
        ? existingOrder?.unitCostSnapshot ?? existingOrder?.costPrice ?? null
        : Number(form.costPrice)

    if (
      canViewPurchaseCost &&
      form.costPrice.trim() !== '' &&
      (!Number.isFinite(costPrice) || costPrice < 0)
    ) {
      setFormError('Unit cost cannot be negative.')
      return
    }

    const paidAmount =
      form.paidAmount.trim() === ''
        ? existingOrder
          ? existingOrder.paidAmount ?? 0
          : 0
        : Number(form.paidAmount)

    if (
      form.paidAmount.trim() !== '' &&
      (!Number.isFinite(paidAmount) ||
        paidAmount < 0 ||
        paidAmount > orderTotal)
    ) {
      setFormError(
        'Paid amount must be between zero and the order total.',
      )
      return
    }

    const nextNumber =
      Math.max(
        1000,
        ...orders.map(
          (order) => Number(order.id.replace('NP-', '')) || 0,
        ),
        ...trash.map(
          (order) => Number(order.id.replace('NP-', '')) || 0,
        ),
      ) + 1

    const orderId = editingOrderId || `NP-${nextNumber}`

    setBusy(true)
    setFormError('')

    try {
      const addedPhotoIds = orderPhotos.length
        ? await saveOrderPhotos(orderId, orderPhotos)
        : []

      // Apply inventory stock adjustments atomically
      let unitCostSnapshot =
        existingOrder?.unitCostSnapshot ?? costPrice

      if (wasActiveBatchOrder && !willBeActiveBatchOrder) {
        restoreBatchStock(
          businessId,
          existingOrder.batchId,
          existingOrder.items,
        )
      } else if (!wasActiveBatchOrder && willBeActiveBatchOrder) {
        const result = deductBatchStock(businessId, form.batchId, quantity)
        unitCostSnapshot = result.unitCostSnapshot
      } else if (wasActiveBatchOrder && willBeActiveBatchOrder) {
        if (existingOrder.batchId === form.batchId) {
          const delta = quantity - Number(existingOrder.items || 0)
          if (delta > 0) {
            const result = deductBatchStock(businessId, form.batchId, delta)
            unitCostSnapshot =
              existingOrder.unitCostSnapshot ?? result.unitCostSnapshot
          } else if (delta < 0) {
            restoreBatchStock(businessId, form.batchId, Math.abs(delta))
          }
        } else {
          restoreBatchStock(
            businessId,
            existingOrder.batchId,
            existingOrder.items,
          )
          const result = deductBatchStock(businessId, form.batchId, quantity)
          unitCostSnapshot = result.unitCostSnapshot
        }
      } else if (nextBatch && unitCostSnapshot == null) {
        unitCostSnapshot = Number(nextBatch.unitCost || 0)
      }

      if (canViewPurchaseCost && form.costPrice.trim() !== '') {
        costPrice = Number(form.costPrice)
        if (!nextBatch) {
          unitCostSnapshot = costPrice
        }
      } else if (unitCostSnapshot != null) {
        costPrice = unitCostSnapshot
      }

      const savedOrder = {
        ...(existingOrder || {}),
        id: orderId,
        customer: form.customer.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || 'No email provided',
        productId: form.productId || existingOrder?.productId || '',
        batchId: form.batchId || existingOrder?.batchId || '',
        batchCode: nextBatch?.batchCode || existingOrder?.batchCode || '',
        product: form.product.trim(),
        date:
          existingOrder?.date ||
          new Date().toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
        createdAt: existingOrder?.createdAt || new Date().toISOString(),
        amount: orderTotal,
        items: quantity,
        status: form.status,
        costPrice,
        unitCostSnapshot,
        paidAmount,
        dueAmount: Math.max(0, orderTotal - paidAmount),
        priority: form.priority || 'Normal',
        deadline: form.deadline || '',
        actionTag: form.actionTag || '',
        moderatorName: form.moderatorName || '',
        packingStaffName: form.packingStaffName || '',
        packedAt:
          (form.status === 'Submitted to Courier' ||
            form.status === 'Completed') &&
          !existingOrder?.packedAt
            ? new Date().toISOString()
            : existingOrder?.packedAt || '',
        notes: existingOrder?.notes || [],
        issues: existingOrder?.issues || [],
        photoIds: [
          ...(existingOrder?.photoIds || []),
          ...addedPhotoIds,
        ],
      }

      if (editingOrderId) {
        setOrders((previous) =>
          previous.map((order) =>
            order.id === editingOrderId ? savedOrder : order,
          ),
        )
        if (existingOrder?.dbId) {
          pushToBackend(`/orders/${existingOrder.dbId}`, 'PUT', {
            customerName: savedOrder.customer,
            customerPhone: savedOrder.phone,
            customerEmail: savedOrder.email,
            productName: savedOrder.product,
            quantity: savedOrder.items,
            unitPrice: price,
            paidAmount: savedOrder.paidAmount,
            priority: savedOrder.priority,
            deadline: savedOrder.deadline || null,
            actionTag: savedOrder.actionTag,
            moderatorName: savedOrder.moderatorName,
            packingStaffName: savedOrder.packingStaffName,
          })
        }
      } else {
        setOrders((previous) => [savedOrder, ...previous])
        pushToBackend('/orders', 'POST', {
          customerName: savedOrder.customer,
          customerPhone: savedOrder.phone,
          customerEmail: savedOrder.email,
          productId: savedOrder.productId || null,
          batchId: savedOrder.batchId || null,
          productName: savedOrder.product,
          quantity: savedOrder.items,
          unitPrice: price,
          paidAmount: savedOrder.paidAmount,
          status: savedOrder.status,
          priority: savedOrder.priority,
          deadline: savedOrder.deadline || null,
          actionTag: savedOrder.actionTag,
          moderatorName: savedOrder.moderatorName,
          packingStaffName: savedOrder.packingStaffName,
        })
      }

      setSearch('')
      setStatusFilter('All Statuses')
      setForm({ ...emptyForm })
      setOrderPhotos([])
      setEditingOrderId(null)
      setFormOpen(false)
      window.dispatchEvent(new Event('npulse-orders-updated'))
    } catch (error) {
      console.error('Could not save order:', error)
      setFormError(
        'Could not save the order or photos. Please try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  function moveToTrash(order) {
    if (!window.confirm(`Move order ${order.id} to Recycle Bin?`)) {
      return
    }

    if (order.batchId && order.status !== 'Cancelled') {
      restoreBatchStock(businessId, order.batchId, order.items)
    }

    setOrders((previous) =>
      previous.filter((item) => item.id !== order.id),
    )

    setTrash((previous) => [
      { ...order, deletedAt: new Date().toISOString() },
      ...previous,
    ])
    if (order.dbId) {
      pushToBackend(`/orders/${order.dbId}`, 'DELETE')
    }
    window.dispatchEvent(new Event('npulse-orders-updated'))
  }

  function restoreOrder(order) {
    if (order.batchId && order.status !== 'Cancelled') {
      try {
        deductBatchStock(businessId, order.batchId, order.items)
      } catch (err) {
        window.alert(
          err.message || 'Cannot restore order: insufficient batch stock.',
        )
        return
      }
    }

    const restoredOrder = { ...order }
    delete restoredOrder.deletedAt

    setTrash((previous) =>
      previous.filter((item) => item.id !== order.id),
    )

    setOrders((previous) => [restoredOrder, ...previous])
    if (order.dbId) {
      pushToBackend(`/orders/${order.dbId}/restore`, 'PATCH')
    }
    window.dispatchEvent(new Event('npulse-orders-updated'))
  }

  async function permanentlyDelete(order) {
    const confirmed = window.confirm(
      `Permanently delete ${order.id} and its photos? This cannot be undone.`,
    )

    if (!confirmed) return

    try {
      await deleteOrderPhotos(order.id)
      setTrash((previous) =>
        previous.filter((item) => item.id !== order.id),
      )
    } catch (error) {
      console.error('Could not permanently delete order:', error)
      window.alert('Could not delete this order. Please try again.')
    }
  }

  async function openGallery(order) {
    try {
      const photos = await getOrderPhotos(order.id)
      setGalleryPhotos(photos)
      setGallery(order)
    } catch (error) {
      console.error('Could not load order photos:', error)
      window.alert('Could not load order photos.')
    }
  }

  function closeGallery() {
    galleryPhotos.forEach((photo) => URL.revokeObjectURL(photo.url))
    setGalleryPhotos([])
    setGallery(null)
  }

  async function emptyRecycleBin() {
    const confirmed = window.confirm(
      'Permanently delete every order in the Recycle Bin? This cannot be undone.',
    )

    if (!confirmed) return

    try {
      for (const order of trash) {
        await deleteOrderPhotos(order.id)
      }

      setTrash([])
    } catch (error) {
      console.error('Could not empty Recycle Bin:', error)
      window.alert('Some photos could not be deleted. Please try again.')
    }
  }

  const displayedOrders = showTrash ? trash : filteredOrders

  return (
    <section className="orders-page">
      <div className="orders-page-heading">
        <div>
          <p className="orders-page-eyebrow">BUSINESS MANAGEMENT</p>
          <h2>{showTrash ? 'Recycle Bin' : 'Orders'}</h2>
          <p className="orders-page-description">
            {showTrash
              ? 'Restore deleted orders or permanently remove them.'
              : 'Search, review, and manage your customer orders.'}
          </p>
        </div>

        <div className="orders-page-actions">
          <button
            className="orders-secondary-button"
            type="button"
            onClick={() => setShowTrash((value) => !value)}
          >
            {showTrash
              ? '← Back to Orders'
              : `Recycle Bin (${trash.length})`}
          </button>

          {!showTrash && (
            <button
              className="orders-add-button"
              type="button"
              onClick={openForm}
            >
              <span aria-hidden="true">＋</span> Add New Order
            </button>
          )}
        </div>
      </div>

      {!showTrash && (
        <div className="orders-overview-grid">
          <article className="orders-overview-card overview-total">
            <span className="overview-icon">▤</span>
            <span className="overview-label">Total Orders</span>
            <strong>{totalOrders}</strong>
            <small>Active orders</small>
          </article>

          <article className="orders-overview-card overview-pending">
            <span className="overview-icon">◷</span>
            <span className="overview-label">Pending Orders</span>
            <strong>{pendingOrders}</strong>
            <small>Need attention</small>
          </article>

          <article className="orders-overview-card overview-completed">
            <span className="overview-icon">✓</span>
            <span className="overview-label">Completed Orders</span>
            <strong>{completedOrders}</strong>
            <small>Successfully completed</small>
          </article>

          <article className="orders-overview-card overview-revenue">
            <span className="overview-icon">
              {canViewPurchaseCost ? '৳' : '🚚'}
            </span>
            <span className="overview-label">
              {canViewPurchaseCost ? 'Sales' : 'In Courier'}
            </span>
            <strong>
              {canViewPurchaseCost
                ? formatCurrency(totalRevenue)
                : orders.filter((o) => o.status === 'Submitted to Courier')
                    .length}
            </strong>
            <small>
              {canViewPurchaseCost
                ? 'Completed orders only'
                : 'Submitted to courier'}
            </small>
          </article>
        </div>
      )}

      {formOpen && (
        <div
          className="order-form-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm()
          }}
        >
          <section
            className="order-form-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-form-title"
          >
            <div className="order-form-header">
              <div>
                <p className="orders-page-eyebrow">ORDER MANAGEMENT</p>
                <h3 id="order-form-title">
                  {editingOrderId ? 'Edit Order' : 'Create New Order'}
                </h3>
                <p>
                  {editingOrderId
                    ? 'Update the order details below.'
                    : 'Enter the customer and order details below.'}
                </p>
              </div>

              <button
                className="order-form-close"
                type="button"
                onClick={closeForm}
                aria-label="Close form"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="order-form-grid">
                <label className="order-form-field">
                  <span>Customer Name <b>*</b></span>
                  <input
                    name="customer"
                    value={form.customer}
                    onChange={updateForm}
                    placeholder="e.g. Rahim Ahmed"
                    required
                  />
                </label>

                <label className="order-form-field">
                  <span>Phone Number <b>*</b></span>
                  <input
                    name="phone"
                    type="tel"
                    value={form.phone}
                    onChange={updateForm}
                    placeholder="01712345678"
                    required
                  />
                </label>

                <label className="order-form-field">
                  <span>Email Address</span>
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={updateForm}
                    placeholder="customer@example.com"
                  />
                </label>

                {activeProducts.length > 0 ? (
                  <label className="order-form-field">
                    <span>Product <b>*</b></span>
                    <select
                      name="productId"
                      value={form.productId}
                      onChange={handleProductSelect}
                      required={!editingOrderId}
                    >
                      <option value="">Choose a product</option>
                      {activeProducts.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name} ({product.sku})
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="order-form-field">
                    <span>Product Name <b>*</b></span>
                    <input
                      name="product"
                      value={form.product}
                      onChange={updateForm}
                      placeholder="Product name"
                      required
                    />
                  </label>
                )}

                {form.productId && (
                  <label className="order-form-field">
                    <span>
                      Batch Code <b>*</b>
                    </span>
                    <select
                      name="batchId"
                      value={form.batchId}
                      onChange={handleBatchSelect}
                      required
                    >
                      <option value="">Choose a batch</option>
                      {productBatches.map((batch) => (
                        <option
                          key={batch.id}
                          value={batch.id}
                          disabled={
                            Number(batch.remainingQty) <= 0 &&
                            batch.id !== form.batchId
                          }
                        >
                          {batch.batchCode} ({batch.remainingQty} available)
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {activeProducts.length > 0 && !form.productId && editingOrderId && (
                  <label className="order-form-field">
                    <span>Product Name <b>*</b></span>
                    <input
                      name="product"
                      value={form.product}
                      onChange={updateForm}
                      placeholder="Product name"
                      required
                    />
                  </label>
                )}

                <label className="order-form-field">
                  <span>
                    Quantity <b>*</b>
                    {selectedBatch
                      ? ` (Max ${selectedBatch.remainingQty})`
                      : ''}
                  </span>
                  <input
                    name="quantity"
                    type="number"
                    min="1"
                    step="1"
                    value={form.quantity}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label className="order-form-field">
                  <span>Unit Price (৳) <b>*</b></span>
                  <input
                    name="price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.price}
                    onChange={updateForm}
                    placeholder="850"
                    required
                  />
                </label>

                {canViewPurchaseCost && (
                  <label className="order-form-field">
                    <span>Unit Cost (৳)</span>
                    <input
                      name="costPrice"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.costPrice}
                      onChange={updateForm}
                      placeholder="Product purchase cost"
                      readOnly={Boolean(form.batchId)}
                    />
                  </label>
                )}

                <label className="order-form-field">
                  <span>Paid Amount (৳)</span>
                  <input
                    name="paidAmount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.paidAmount}
                    onChange={updateForm}
                    placeholder="Amount received"
                  />
                </label>

                <label className="order-form-field">
                  <span>Order Status</span>
                  <select
                    name="status"
                    value={form.status}
                    onChange={updateForm}
                  >
                    {ORDER_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="order-form-field">
                  <span>Priority</span>
                  <select
                    name="priority"
                    value={form.priority}
                    onChange={updateForm}
                  >
                    <option value="Normal">Normal</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </label>

                <label className="order-form-field">
                  <span>Target Dispatch Deadline</span>
                  <input
                    name="deadline"
                    type="datetime-local"
                    value={form.deadline}
                    onChange={updateForm}
                  />
                </label>

                <label className="order-form-field">
                  <span>Action Tag</span>
                  <select
                    name="actionTag"
                    value={form.actionTag}
                    onChange={updateForm}
                  >
                    <option value="">None</option>
                    {ACTION_TAGS.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="order-form-field">
                  <span>Moderator / Taken By</span>
                  <select
                    name="moderatorName"
                    value={form.moderatorName}
                    onChange={updateForm}
                  >
                    <option value="">Business Owner / Unassigned</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.name}>
                        {emp.name} ({emp.role})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="order-form-field">
                  <span>Packing Staff</span>
                  <select
                    name="packingStaffName"
                    value={form.packingStaffName}
                    onChange={updateForm}
                  >
                    <option value="">Unassigned</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.name}>
                        {emp.name} ({emp.role})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <OrderPhotos
                files={orderPhotos}
                onChange={setOrderPhotos}
              />

              <div className="order-form-total">
                <span>Order Total</span>
                <strong>
                  {formatCurrency(
                    (Number(form.quantity) || 0) *
                      (Number(form.price) || 0),
                  )}
                </strong>
              </div>

              {formError && (
                <p className="order-form-error" role="alert">
                  {formError}
                </p>
              )}

              <div className="order-form-actions">
                <button
                  className="order-form-cancel"
                  type="button"
                  onClick={closeForm}
                  disabled={busy}
                >
                  Cancel
                </button>

                <button
                  className="order-form-save"
                  type="submit"
                  disabled={busy}
                >
                  {busy
                    ? 'Saving...'
                    : editingOrderId
                      ? 'Update Order'
                      : 'Save Order'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {gallery && (
        <div
          className="order-form-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeGallery()
          }}
        >
          <section
            className="order-form-modal order-gallery-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="gallery-title"
          >
            <div className="order-form-header">
              <div>
                <p className="orders-page-eyebrow">ORDER PHOTOS</p>
                <h3 id="gallery-title">{gallery.id}</h3>
                <p>
                  {gallery.customer} · {galleryPhotos.length} photos
                </p>
              </div>

              <button
                className="order-form-close"
                type="button"
                onClick={closeGallery}
                aria-label="Close gallery"
              >
                ×
              </button>
            </div>

            {galleryPhotos.length ? (
              <div className="order-saved-gallery">
                {galleryPhotos.map((photo) => (
                  <a
                    key={photo.id}
                    href={photo.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img src={photo.url} alt={photo.name} />
                  </a>
                ))}
              </div>
            ) : (
              <p className="orders-page-description">
                No photos attached to this order.
              </p>
            )}
          </section>
        </div>
      )}

      <div className="orders-list-card">
        <div className="orders-list-heading">
          <div>
            <h3>{showTrash ? 'Deleted Orders' : 'All Orders'}</h3>
            <p>
              {showTrash
                ? 'Deleted orders remain here until permanently removed.'
                : 'Find an order or filter by its current status.'}
            </p>
          </div>

          <span className="orders-result-count">
            {displayedOrders.length} results
          </span>
        </div>

        {!showTrash && (
          <div className="orders-toolbar">
            <label className="orders-search">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search order ID, customer..."
                aria-label="Search orders"
              />
            </label>

            <label className="orders-filter">
              <span className="sr-only">Filter by status</span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>

            <label className="orders-filter">
              <span className="sr-only">Filter by date</span>
              <select
                value={dateFilter}
                onChange={(event) => setDateFilter(event.target.value)}
              >
                <option value="All Dates">All Dates</option>
                <option value="Today">Today</option>
                <option value="Yesterday">Yesterday</option>
                <option value="This Month">This Month</option>
              </select>
            </label>

            <label className="orders-filter">
              <span className="sr-only">Filter by priority or tag</span>
              <select
                value={opsFilter}
                onChange={(event) => setOpsFilter(event.target.value)}
              >
                <option value="All">All Priority & Tags</option>
                <option value="Urgent">Urgent Only</option>
                <option value="Late">Late / Overdue</option>
                <option value="OpenIssues">Open Issues</option>
                {ACTION_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {displayedOrders.length > 0 ? (
          <>
            <div className="orders-page-table-wrap">
              <table className="orders-page-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Customer</th>
                    <th>Date</th>
                    <th>Items</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {displayedOrders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <strong className="orders-page-id">
                          #{order.id}
                        </strong>
                        <div className="order-ops-badges">
                          {order.priority === 'Urgent' && (
                            <span className="ops-badge urgent">Urgent</span>
                          )}
                          {isOrderLate(order) && (
                            <span className="ops-badge late">LATE</span>
                          )}
                          {order.actionTag && (
                            <span className="ops-badge tag">
                              {order.actionTag}
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <div className="orders-page-customer">
                          <span className="orders-customer-avatar">
                            {(order.customer || '')
                              .split(' ')
                              .map((part) => part[0])
                              .slice(0, 2)
                              .join('')}
                          </span>

                          <span className="orders-customer-text">
                            <strong>{order.customer}</strong>
                            <small>{order.email}</small>
                          </span>
                        </div>
                      </td>

                      <td className="orders-page-date">{order.date}</td>
                      <td className="orders-page-items">
                        {order.items} items
                        {order.batchCode ? (
                          <small style={{ display: 'block', color: '#64748b' }}>
                            Batch: {order.batchCode}
                          </small>
                        ) : null}
                      </td>

                      <td>
                        <strong className="orders-page-amount">
                          {formatCurrency(order.amount)}
                        </strong>
                      </td>

                      <td>
                        {!showTrash ? (
                          <select
                            className="order-status-select"
                            value={
                              ORDER_STATUSES.includes(order.status)
                                ? order.status
                                : 'Pending'
                            }
                            onChange={(event) =>
                              updateOrderStatus(
                                order.id,
                                event.target.value,
                              )
                            }
                            aria-label={`Change status for ${order.id}`}
                          >
                            {ORDER_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <OrderStatus status={order.status} />
                        )}
                      </td>

                      <td>
                        <div className="order-row-actions">
                          {!showTrash && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditForm(order)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setOpsOrderId(order.id)}
                              >
                                Notes
                                {(order.notes?.length || order.issues?.length)
                                  ? ` (${(order.notes?.length || 0) + (order.issues?.length || 0)})`
                                  : ''}
                              </button>
                              <button
                                type="button"
                                onClick={() => openGallery(order)}
                              >
                                Photos
                                {order.photoIds?.length
                                  ? ` (${order.photoIds.length})`
                                  : ''}
                              </button>
                              <button
                                type="button"
                                onClick={() => moveToTrash(order)}
                              >
                                Delete
                              </button>
                            </>
                          )}

                          {showTrash && (
                            <>
                              <button
                                type="button"
                                onClick={() => restoreOrder(order)}
                              >
                                Restore
                              </button>
                              <button
                                type="button"
                                className="danger"
                                onClick={() => permanentlyDelete(order)}
                              >
                                Delete permanently
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="orders-mobile-list">
              {displayedOrders.map((order) => (
                <article className="orders-mobile-item" key={order.id}>
                  <div className="orders-mobile-top">
                    <div className="orders-page-customer">
                      <span className="orders-customer-avatar">
                        {(order.customer || '')
                          .split(' ')
                          .map((part) => part[0])
                          .slice(0, 2)
                          .join('')}
                      </span>

                      <span className="orders-customer-text">
                        <strong>{order.customer}</strong>
                        <small>#{order.id}</small>
                      </span>
                    </div>

                    {showTrash ? (
                      <OrderStatus status={order.status} />
                    ) : (
                      <select
                        className="order-status-select"
                        value={
                          ORDER_STATUSES.includes(order.status)
                            ? order.status
                            : 'Pending'
                        }
                        onChange={(event) =>
                          updateOrderStatus(
                            order.id,
                            event.target.value,
                          )
                        }
                        aria-label={`Change status for ${order.id}`}
                      >
                        {ORDER_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="orders-mobile-bottom">
                    <span>
                      {order.date} · {order.items} items
                      {order.batchCode ? ` · Batch: ${order.batchCode}` : ''}
                    </span>
                    <strong>{formatCurrency(order.amount)}</strong>
                  </div>

                  <div className="order-row-actions">
                    {!showTrash && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditForm(order)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setOpsOrderId(order.id)}
                        >
                          Notes
                          {(order.notes?.length || order.issues?.length)
                            ? ` (${(order.notes?.length || 0) + (order.issues?.length || 0)})`
                            : ''}
                        </button>
                        <button
                          type="button"
                          onClick={() => openGallery(order)}
                        >
                          Photos
                        </button>
                        <button
                          type="button"
                          onClick={() => moveToTrash(order)}
                        >
                          Delete
                        </button>
                      </>
                    )}

                    {showTrash && (
                      <>
                        <button
                          type="button"
                          onClick={() => restoreOrder(order)}
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          className="danger"
                          onClick={() => permanentlyDelete(order)}
                        >
                          Delete permanently
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </>
        ) : (
          <div className="orders-empty-state">
            <span aria-hidden="true">{showTrash ? '♲' : '⌕'}</span>
            <strong>
              {showTrash ? 'Recycle Bin is empty' : 'No orders found'}
            </strong>
            <p>
              {showTrash
                ? 'Deleted orders will appear here.'
                : 'Try another search term or change the status filter.'}
            </p>

            {!showTrash && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setStatusFilter('All Statuses')
                  setOpsFilter('All')
                  setDateFilter('All Dates')
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        <div className="orders-list-footer">
          <span>
            {showTrash
              ? `${trash.length} deleted orders`
              : `Showing ${filteredOrders.length} of ${totalOrders} orders`}
          </span>

          {!showTrash && (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setStatusFilter('All Statuses')
                setOpsFilter('All')
                setDateFilter('All Dates')
              }}
            >
              Reset filters
            </button>
          )}

          {showTrash && trash.length > 0 && (
            <button type="button" onClick={emptyRecycleBin}>
              Empty Recycle Bin
            </button>
          )}
        </div>
      </div>

      {opsOrderId &&
        orders.find((o) => o.id === opsOrderId) && (
          <OrderOperationsModal
            order={orders.find((o) => o.id === opsOrderId)}
            employees={employees}
            currentActor={
              canViewPurchaseCost ? 'Business Owner' : 'Moderator'
            }
            onClose={() => setOpsOrderId(null)}
            onSaveOperations={saveOrderOperations}
          />
        )}

      <p className="orders-page-demo-note">
        Orders and status changes are saved in this browser. Photos are stored
        in IndexedDB. This is local storage, not a server backup.
      </p>
    </section>
  )
}

export default OrdersPage
