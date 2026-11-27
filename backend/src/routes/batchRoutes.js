import express from 'express'
import { query } from '../db/pool.js'
import { canViewCost, requireAuth } from '../middleware/auth.js'

const router = express.Router()
router.use(requireAuth)

router.get('/', async (req, res, next) => {
  try {
    const includeCost = canViewCost(req.user)
    const columns = includeCost
      ? 'id, business_id, product_id, batch_code, purchased_qty, remaining_qty, total_purchase_cost, unit_cost, purchased_at, adjustments, created_at, updated_at'
      : 'id, business_id, product_id, batch_code, purchased_qty, remaining_qty, purchased_at, created_at, updated_at'

    const result = await query(
      `SELECT ${columns} FROM batches
       WHERE business_id = $1
       ORDER BY created_at DESC`,
      [req.user.businessId],
    )
    return res.json(result.rows)
  } catch (err) {
    return next(err)
  }
})

router.post('/', async (req, res, next) => {
  try {
    if (!canViewCost(req.user)) {
      return res
        .status(403)
        .json({ error: 'Only Business Owner can add purchase batches.' })
    }

    const {
      productId,
      batchCode,
      purchasedQty,
      totalPurchaseCost,
      purchasedAt,
    } = req.body

    const qty = Number(purchasedQty)
    const cost = Number(totalPurchaseCost)

    if (!productId || !batchCode?.trim()) {
      return res
        .status(400)
        .json({ error: 'Product and Batch Code are required.' })
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      return res
        .status(400)
        .json({ error: 'Purchased quantity must be a positive integer.' })
    }
    if (!Number.isFinite(cost) || cost < 0) {
      return res.status(400).json({ error: 'Invalid purchase cost.' })
    }

    const unitCost = cost / qty
    const result = await query(
      `INSERT INTO batches (
         business_id, product_id, batch_code, purchased_qty, remaining_qty,
         total_purchase_cost, unit_cost, purchased_at
       )
       VALUES ($1, $2, $3, $4, $4, $5, $6, COALESCE($7::timestamptz, NOW()))
       RETURNING *`,
      [
        req.user.businessId,
        productId,
        batchCode.trim(),
        qty,
        cost,
        unitCost,
        purchasedAt || null,
      ],
    )
    return res.status(201).json(result.rows[0])
  } catch (err) {
    if (err.code === '23505') {
      return res
        .status(409)
        .json({ error: 'This Batch Code already exists.' })
    }
    return next(err)
  }
})

router.put('/:id', async (req, res, next) => {
  try {
    if (!canViewCost(req.user)) {
      return res
        .status(403)
        .json({ error: 'Only Business Owner can edit batches.' })
    }

    const existingRes = await query(
      'SELECT * FROM batches WHERE id = $1 AND business_id = $2',
      [req.params.id, req.user.businessId],
    )
    if (existingRes.rowCount === 0) {
      return res.status(404).json({ error: 'Batch not found.' })
    }

    const existing = existingRes.rows[0]
    const nextQty =
      req.body.purchasedQty !== undefined
        ? Number(req.body.purchasedQty)
        : existing.purchased_qty
    const nextCost =
      req.body.totalPurchaseCost !== undefined
        ? Number(req.body.totalPurchaseCost)
        : Number(existing.total_purchase_cost)

    const delta = nextQty - existing.purchased_qty
    const nextRemaining = existing.remaining_qty + delta
    if (nextRemaining < 0) {
      return res.status(400).json({
        error: 'Purchased quantity cannot be less than already used stock.',
      })
    }

    const result = await query(
      `UPDATE batches
       SET batch_code = COALESCE($1, batch_code),
           purchased_qty = $2,
           remaining_qty = $3,
           total_purchase_cost = $4,
           unit_cost = $5,
           purchased_at = COALESCE($6::timestamptz, purchased_at),
           updated_at = NOW()
       WHERE id = $7 AND business_id = $8
       RETURNING *`,
      [
        req.body.batchCode?.trim() || null,
        nextQty,
        nextRemaining,
        nextCost,
        nextCost / nextQty,
        req.body.purchasedAt || null,
        req.params.id,
        req.user.businessId,
      ],
    )
    return res.json(result.rows[0])
  } catch (err) {
    if (err.code === '23505') {
      return res
        .status(409)
        .json({ error: 'This Batch Code already exists.' })
    }
    return next(err)
  }
})

router.patch('/:id/adjust', async (req, res, next) => {
  try {
    if (!canViewCost(req.user)) {
      return res
        .status(403)
        .json({ error: 'Only Business Owner can adjust batch stock.' })
    }

    const nextQty = Number(req.body.newRemainingQty)
    if (!Number.isInteger(nextQty) || nextQty < 0) {
      return res
        .status(400)
        .json({ error: 'Remaining quantity must be >= 0.' })
    }

    const existingRes = await query(
      'SELECT * FROM batches WHERE id = $1 AND business_id = $2',
      [req.params.id, req.user.businessId],
    )
    if (existingRes.rowCount === 0) {
      return res.status(404).json({ error: 'Batch not found.' })
    }

    const existing = existingRes.rows[0]
    const adjustment = {
      id: crypto.randomUUID(),
      previousQty: existing.remaining_qty,
      newQty: nextQty,
      delta: nextQty - existing.remaining_qty,
      reason: req.body.reason?.trim() || 'Manual stock adjustment',
      adjustedAt: new Date().toISOString(),
    }

    const nextHistory = [adjustment, ...(existing.adjustments || [])]
    const result = await query(
      `UPDATE batches
       SET remaining_qty = $1,
           adjustments = $2::jsonb,
           updated_at = NOW()
       WHERE id = $3 AND business_id = $4
       RETURNING *`,
      [
        nextQty,
        JSON.stringify(nextHistory),
        req.params.id,
        req.user.businessId,
      ],
    )
    return res.json(result.rows[0])
  } catch (err) {
    return next(err)
  }
})

router.delete('/:id', async (req, res, next) => {
  try {
    if (!canViewCost(req.user)) {
      return res
        .status(403)
        .json({ error: 'Only Business Owner can delete batches.' })
    }

    const existingRes = await query(
      'SELECT * FROM batches WHERE id = $1 AND business_id = $2',
      [req.params.id, req.user.businessId],
    )
    if (existingRes.rowCount === 0) {
      return res.status(404).json({ error: 'Batch not found.' })
    }
    const batch = existingRes.rows[0]
    if (batch.remaining_qty < batch.purchased_qty) {
      return res.status(400).json({
        error: 'Cannot delete a batch that has already been used in orders.',
      })
    }

    await query('DELETE FROM batches WHERE id = $1 AND business_id = $2', [
      req.params.id,
      req.user.businessId,
    ])
    return res.json({ deleted: true })
  } catch (err) {
    return next(err)
  }
})

export default router
