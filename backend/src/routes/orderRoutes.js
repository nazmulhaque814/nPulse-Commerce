import express from 'express'
import { query, withTransaction } from '../db/pool.js'
import { canViewCost, requireAuth } from '../middleware/auth.js'

const router = express.Router()
router.use(requireAuth)

router.get('/', async (req, res, next) => {
  try {
    const includeCost = canViewCost(req.user)
    const trash = req.query.trash === 'true'

    const cols = includeCost
      ? '*'
      : `id, business_id, order_code, customer_name, customer_phone, customer_email,
         product_id, batch_id, batch_code, product_name, quantity, unit_price, amount,
         paid_amount, due_amount, status, priority, deadline, action_tag,
         moderator_name, packing_staff_name, packed_at, notes, issues,
         is_deleted, deleted_at, created_at, updated_at`

    const result = await query(
      `SELECT ${cols} FROM orders
       WHERE business_id = $1 AND is_deleted = $2
       ORDER BY created_at DESC`,
      [req.user.businessId, trash],
    )
    return res.json(result.rows)
  } catch (err) {
    return next(err)
  }
})

router.post('/', async (req, res, next) => {
  try {
    const {
      customerName,
      customerPhone,
      customerEmail,
      productId,
      batchId,
      productName,
      quantity,
      unitPrice,
      paidAmount,
      status = 'Pending',
      priority = 'Normal',
      deadline,
      actionTag,
      moderatorName,
      packingStaffName,
    } = req.body

    const qty = Number(quantity)
    const price = Number(unitPrice)
    const paid = Number(paidAmount || 0)

    if (!customerName?.trim() || !customerPhone?.trim() || !productName?.trim()) {
      return res
        .status(400)
        .json({ error: 'Customer name, phone, and product are required.' })
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      return res
        .status(400)
        .json({ error: 'Quantity must be a positive integer.' })
    }
    if (!Number.isFinite(price) || price <= 0) {
      return res
        .status(400)
        .json({ error: 'Unit price must be greater than zero.' })
    }

    const orderTotal = qty * price
    if (!Number.isFinite(paid) || paid < 0 || paid > orderTotal) {
      return res.status(400).json({
        error: 'Paid amount must be between zero and the order total.',
      })
    }

    const created = await withTransaction(async (client) => {
      let unitCostSnapshot = null
      let batchCode = ''

      if (batchId) {
        const batchRes = await client.query(
          `SELECT * FROM batches
           WHERE id = $1 AND business_id = $2
           FOR UPDATE`,
          [batchId, req.user.businessId],
        )
        if (batchRes.rowCount === 0) {
          const err = new Error('Selected batch not found.')
          err.status = 404
          throw err
        }

        const batch = batchRes.rows[0]
        batchCode = batch.batch_code
        unitCostSnapshot = Number(batch.unit_cost)

        if (status !== 'Cancelled') {
          if (batch.remaining_qty < qty) {
            const err = new Error(
              `Insufficient stock in batch ${batch.batch_code}. Only ${batch.remaining_qty} available.`,
            )
            err.status = 409
            throw err
          }

          await client.query(
            `UPDATE batches
             SET remaining_qty = remaining_qty - $1, updated_at = NOW()
             WHERE id = $2`,
            [qty, batch.id],
          )
        }
      }

      const countRes = await client.query(
        'SELECT COUNT(*)::int AS cnt FROM orders WHERE business_id = $1',
        [req.user.businessId],
      )
      const orderCode = `NP-${1001 + countRes.rows[0].cnt}`
      const packedAt =
        status === 'Submitted to Courier' || status === 'Completed'
          ? new Date().toISOString()
          : null

      const insertRes = await client.query(
        `INSERT INTO orders (
           business_id, order_code, customer_name, customer_phone, customer_email,
           product_id, batch_id, batch_code, product_name, quantity, unit_price,
           amount, unit_cost_snapshot, paid_amount, due_amount, status, priority,
           deadline, action_tag, moderator_name, packing_staff_name, packed_at
         )
         VALUES (
           $1, $2, $3, $4, $5,
           $6, $7, $8, $9, $10, $11,
           $12, $13, $14, $15, $16, $17,
           $18, $19, $20, $21, $22
         )
         RETURNING *`,
        [
          req.user.businessId,
          orderCode,
          customerName.trim(),
          customerPhone.trim(),
          customerEmail?.trim() || '',
          productId || null,
          batchId || null,
          batchCode,
          productName.trim(),
          qty,
          price,
          orderTotal,
          unitCostSnapshot,
          paid,
          Math.max(0, orderTotal - paid),
          status,
          priority,
          deadline || null,
          actionTag || '',
          moderatorName || req.user.name || '',
          packingStaffName || '',
          packedAt,
        ],
      )

      const row = insertRes.rows[0]
      if (!canViewCost(req.user)) {
        delete row.unit_cost_snapshot
      }
      return row
    })

    return res.status(201).json(created)
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message })
    }
    return next(err)
  }
})

router.patch('/:id/status', async (req, res, next) => {
  try {
    const { status: newStatus } = req.body
    if (!newStatus) {
      return res.status(400).json({ error: 'Status is required.' })
    }

    const updated = await withTransaction(async (client) => {
      const orderRes = await client.query(
        `SELECT * FROM orders
         WHERE id = $1 AND business_id = $2 AND is_deleted = FALSE
         FOR UPDATE`,
        [req.params.id, req.user.businessId],
      )
      if (orderRes.rowCount === 0) {
        const err = new Error('Order not found.')
        err.status = 404
        throw err
      }

      const order = orderRes.rows[0]
      if (order.batch_id && order.status !== newStatus) {
        if (order.status !== 'Cancelled' && newStatus === 'Cancelled') {
          await client.query(
            `UPDATE batches
             SET remaining_qty = remaining_qty + $1, updated_at = NOW()
             WHERE id = $2 AND business_id = $3`,
            [order.quantity, order.batch_id, req.user.businessId],
          )
        } else if (order.status === 'Cancelled' && newStatus !== 'Cancelled') {
          const batchRes = await client.query(
            `SELECT remaining_qty, batch_code FROM batches
             WHERE id = $1 AND business_id = $2 FOR UPDATE`,
            [order.batch_id, req.user.businessId],
          )
          const batch = batchRes.rows[0]
          if (!batch || batch.remaining_qty < order.quantity) {
            const err = new Error(
              `Insufficient stock in batch ${batch?.batch_code || ''} to reactivate order.`,
            )
            err.status = 409
            throw err
          }
          await client.query(
            `UPDATE batches
             SET remaining_qty = remaining_qty - $1, updated_at = NOW()
             WHERE id = $2`,
            [order.quantity, order.batch_id],
          )
        }
      }

      const packedAt =
        (newStatus === 'Submitted to Courier' || newStatus === 'Completed') &&
        !order.packed_at
          ? new Date().toISOString()
          : order.packed_at

      const updRes = await client.query(
        `UPDATE orders
         SET status = $1, packed_at = $2, updated_at = NOW()
         WHERE id = $3 AND business_id = $4
         RETURNING *`,
        [newStatus, packedAt, req.params.id, req.user.businessId],
      )
      const row = updRes.rows[0]
      if (!canViewCost(req.user)) {
        delete row.unit_cost_snapshot
      }
      return row
    })

    return res.json(updated)
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message })
    }
    return next(err)
  }
})

router.patch('/:id/operations', async (req, res, next) => {
  try {
    const { notes, issues } = req.body
    const result = await query(
      `UPDATE orders
       SET notes = COALESCE($1::jsonb, notes),
           issues = COALESCE($2::jsonb, issues),
           updated_at = NOW()
       WHERE id = $3 AND business_id = $4
       RETURNING *`,
      [
        notes ? JSON.stringify(notes) : null,
        issues ? JSON.stringify(issues) : null,
        req.params.id,
        req.user.businessId,
      ],
    )
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Order not found.' })
    }
    const row = result.rows[0]
    if (!canViewCost(req.user)) {
      delete row.unit_cost_snapshot
    }
    return res.json(row)
  } catch (err) {
    return next(err)
  }
})

router.delete('/:id', async (req, res, next) => {
  try {
    const trashed = await withTransaction(async (client) => {
      const orderRes = await client.query(
        `SELECT * FROM orders
         WHERE id = $1 AND business_id = $2 AND is_deleted = FALSE
         FOR UPDATE`,
        [req.params.id, req.user.businessId],
      )
      if (orderRes.rowCount === 0) {
        const err = new Error('Order not found.')
        err.status = 404
        throw err
      }
      const order = orderRes.rows[0]

      if (order.batch_id && order.status !== 'Cancelled') {
        await client.query(
          `UPDATE batches
           SET remaining_qty = remaining_qty + $1, updated_at = NOW()
           WHERE id = $2 AND business_id = $3`,
          [order.quantity, order.batch_id, req.user.businessId],
        )
      }

      const updRes = await client.query(
        `UPDATE orders
         SET is_deleted = TRUE, deleted_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND business_id = $2
         RETURNING id, order_code, is_deleted, deleted_at`,
        [req.params.id, req.user.businessId],
      )
      return updRes.rows[0]
    })

    return res.json(trashed)
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message })
    }
    return next(err)
  }
})

router.put('/:id', async (req, res, next) => {
  try {
    const {
      customerName,
      customerPhone,
      customerEmail,
      productName,
      quantity,
      unitPrice,
      paidAmount,
      priority,
      deadline,
      actionTag,
      moderatorName,
      packingStaffName,
    } = req.body

    const qty = Number(quantity)
    const price = Number(unitPrice)
    const paid = Number(paidAmount || 0)
    const amount = qty * price

    const result = await query(
      `UPDATE orders
       SET customer_name = COALESCE($1, customer_name),
           customer_phone = COALESCE($2, customer_phone),
           customer_email = COALESCE($3, customer_email),
           product_name = COALESCE($4, product_name),
           quantity = COALESCE($5, quantity),
           unit_price = COALESCE($6, unit_price),
           amount = COALESCE($7, amount),
           paid_amount = COALESCE($8, paid_amount),
           due_amount = COALESCE($9, due_amount),
           priority = COALESCE($10, priority),
           deadline = COALESCE($11, deadline),
           action_tag = COALESCE($12, action_tag),
           moderator_name = COALESCE($13, moderator_name),
           packing_staff_name = COALESCE($14, packing_staff_name),
           updated_at = NOW()
       WHERE id = $15 AND business_id = $16 AND is_deleted = FALSE
       RETURNING *`,
      [
        customerName?.trim() || null,
        customerPhone?.trim() || null,
        customerEmail !== undefined ? customerEmail.trim() : null,
        productName?.trim() || null,
        Number.isInteger(qty) && qty > 0 ? qty : null,
        Number.isFinite(price) && price > 0 ? price : null,
        Number.isFinite(amount) && amount > 0 ? amount : null,
        Number.isFinite(paid) && paid >= 0 ? paid : null,
        Number.isFinite(amount) && Number.isFinite(paid)
          ? Math.max(0, amount - paid)
          : null,
        priority || null,
        deadline || null,
        actionTag !== undefined ? actionTag : null,
        moderatorName !== undefined ? moderatorName : null,
        packingStaffName !== undefined ? packingStaffName : null,
        req.params.id,
        req.user.businessId,
      ],
    )

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Order not found.' })
    }
    const row = result.rows[0]
    if (!canViewCost(req.user)) {
      delete row.unit_cost_snapshot
    }
    return res.json(row)
  } catch (err) {
    return next(err)
  }
})

router.patch('/:id/restore', async (req, res, next) => {
  try {
    const restored = await withTransaction(async (client) => {
      const orderRes = await client.query(
        `SELECT * FROM orders
         WHERE id = $1 AND business_id = $2 AND is_deleted = TRUE
         FOR UPDATE`,
        [req.params.id, req.user.businessId],
      )
      if (orderRes.rowCount === 0) {
        const err = new Error('Deleted order not found.')
        err.status = 404
        throw err
      }

      const order = orderRes.rows[0]
      if (order.batch_id && order.status !== 'Cancelled') {
        const batchRes = await client.query(
          `SELECT remaining_qty, batch_code FROM batches
           WHERE id = $1 AND business_id = $2 FOR UPDATE`,
          [order.batch_id, req.user.businessId],
        )
        const batch = batchRes.rows[0]
        if (!batch || batch.remaining_qty < order.quantity) {
          const err = new Error(
            `Insufficient stock in batch ${batch?.batch_code || ''} to restore order.`,
          )
          err.status = 409
          throw err
        }
        await client.query(
          `UPDATE batches
           SET remaining_qty = remaining_qty - $1, updated_at = NOW()
           WHERE id = $2`,
          [order.quantity, order.batch_id],
        )
      }

      const updRes = await client.query(
        `UPDATE orders
         SET is_deleted = FALSE, deleted_at = NULL, updated_at = NOW()
         WHERE id = $1 AND business_id = $2
         RETURNING *`,
        [req.params.id, req.user.businessId],
      )
      const row = updRes.rows[0]
      if (!canViewCost(req.user)) {
        delete row.unit_cost_snapshot
      }
      return row
    })

    return res.json(restored)
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message })
    }
    return next(err)
  }
})

export default router
