import express from 'express'
import { query } from '../db/pool.js'
import { requireAuth, requireOwner } from '../middleware/auth.js'

const router = express.Router()
router.use(requireAuth)

router.get('/', requireOwner, async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM businesses WHERE id = $1', [
      req.user.businessId,
    ])
    return res.json(result.rows[0] || null)
  } catch (err) {
    return next(err)
  }
})

router.put('/', requireOwner, async (req, res, next) => {
  try {
    const { name, ownerName, phone, email, address, language, currency, plan } =
      req.body

    const result = await query(
      `UPDATE businesses
       SET name = COALESCE($1, name),
           owner_name = COALESCE($2, owner_name),
           phone = COALESCE($3, phone),
           email = COALESCE($4, email),
           address = COALESCE($5, address),
           language = COALESCE($6, language),
           currency = COALESCE($7, currency),
           plan = COALESCE($8, plan),
           updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
      [
        name?.trim() || null,
        ownerName?.trim() || null,
        phone !== undefined ? phone.trim() : null,
        email !== undefined ? email.trim() : null,
        address !== undefined ? address.trim() : null,
        language || null,
        currency || null,
        plan || null,
        req.user.businessId,
      ],
    )
    return res.json(result.rows[0])
  } catch (err) {
    return next(err)
  }
})

router.get('/ai-memories', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT * FROM ai_memories WHERE business_id = $1 ORDER BY created_at DESC`,
      [req.user.businessId],
    )
    return res.json(result.rows)
  } catch (err) {
    return next(err)
  }
})

router.post('/ai-memories', async (req, res, next) => {
  try {
    const { text, tag = 'Business Note' } = req.body
    if (!text?.trim()) {
      return res.status(400).json({ error: 'Memory text is required.' })
    }
    const result = await query(
      `INSERT INTO ai_memories (business_id, text, tag)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [req.user.businessId, text.trim(), tag],
    )
    return res.status(201).json(result.rows[0])
  } catch (err) {
    return next(err)
  }
})

router.delete('/ai-memories/:id', async (req, res, next) => {
  try {
    await query(
      'DELETE FROM ai_memories WHERE id = $1 AND business_id = $2',
      [req.params.id, req.user.businessId],
    )
    return res.json({ deleted: true })
  } catch (err) {
    return next(err)
  }
})

export default router
