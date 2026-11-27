import express from 'express'
import { query } from '../db/pool.js'
import { requireAuth } from '../middleware/auth.js'

const router = express.Router()
router.use(requireAuth)

router.get('/', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT * FROM customers WHERE business_id = $1 ORDER BY created_at DESC`,
      [req.user.businessId],
    )
    return res.json(result.rows)
  } catch (err) {
    return next(err)
  }
})

router.post('/', async (req, res, next) => {
  try {
    const { name, phone, email, address, notes } = req.body
    if (!name?.trim() || !phone?.trim()) {
      return res
        .status(400)
        .json({ error: 'Customer name and phone are required.' })
    }

    const result = await query(
      `INSERT INTO customers (business_id, name, phone, email, address, notes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        req.user.businessId,
        name.trim(),
        phone.trim(),
        email?.trim() || '',
        address?.trim() || '',
        notes?.trim() || '',
      ],
    )
    return res.status(201).json(result.rows[0])
  } catch (err) {
    if (err.code === '23505') {
      return res
        .status(409)
        .json({ error: 'Customer with this phone already exists.' })
    }
    return next(err)
  }
})

router.put('/:id', async (req, res, next) => {
  try {
    const { name, phone, email, address, notes } = req.body
    const result = await query(
      `UPDATE customers
       SET name = COALESCE($1, name),
           phone = COALESCE($2, phone),
           email = COALESCE($3, email),
           address = COALESCE($4, address),
           notes = COALESCE($5, notes),
           updated_at = NOW()
       WHERE id = $6 AND business_id = $7
       RETURNING *`,
      [
        name?.trim() || null,
        phone?.trim() || null,
        email !== undefined ? email.trim() : null,
        address !== undefined ? address.trim() : null,
        notes !== undefined ? notes.trim() : null,
        req.params.id,
        req.user.businessId,
      ],
    )
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Customer not found.' })
    }
    return res.json(result.rows[0])
  } catch (err) {
    return next(err)
  }
})

router.delete('/:id', async (req, res, next) => {
  try {
    const result = await query(
      'DELETE FROM customers WHERE id = $1 AND business_id = $2 RETURNING id',
      [req.params.id, req.user.businessId],
    )
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Customer not found.' })
    }
    return res.json({ deleted: true })
  } catch (err) {
    return next(err)
  }
})

export default router
