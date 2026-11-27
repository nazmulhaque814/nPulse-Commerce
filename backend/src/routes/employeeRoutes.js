import express from 'express'
import bcrypt from 'bcryptjs'
import { query } from '../db/pool.js'
import { requireAuth, requireOwner } from '../middleware/auth.js'

const router = express.Router()
router.use(requireAuth)

router.get('/', requireOwner, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, business_id, name, email, phone, role, salary, image_url, status, permissions, created_at
       FROM users
       WHERE business_id = $1 AND role <> 'owner'
       ORDER BY created_at DESC`,
      [req.user.businessId],
    )
    return res.json(result.rows)
  } catch (err) {
    return next(err)
  }
})

router.post('/', requireOwner, async (req, res, next) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      role = 'moderator',
      salary = 0,
      imageUrl = '',
      permissions = {},
    } = req.body

    if (!name?.trim() || !email?.trim() || !password) {
      return res
        .status(400)
        .json({ error: 'Name, email, and password are required.' })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const safePerms = {
      canCreateOrders: permissions.canCreateOrders !== false,
      canManageInventory: permissions.canManageInventory !== false,
      canViewPurchaseCost: Boolean(permissions.canViewPurchaseCost),
      canViewFinance: Boolean(permissions.canViewFinance),
    }

    const result = await query(
      `INSERT INTO users (
         business_id, name, email, phone, password_hash, role, salary, image_url, permissions
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
       RETURNING id, business_id, name, email, phone, role, salary, image_url, status, permissions, created_at`,
      [
        req.user.businessId,
        name.trim(),
        email.trim().toLowerCase(),
        phone?.trim() || '',
        passwordHash,
        role,
        Number(salary || 0),
        imageUrl,
        JSON.stringify(safePerms),
      ],
    )
    return res.status(201).json(result.rows[0])
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already in use.' })
    }
    return next(err)
  }
})

router.put('/:id', requireOwner, async (req, res, next) => {
  try {
    const { name, phone, role, salary, status, imageUrl, permissions } = req.body
    const result = await query(
      `UPDATE users
       SET name = COALESCE($1, name),
           phone = COALESCE($2, phone),
           role = COALESCE($3, role),
           salary = COALESCE($4, salary),
           status = COALESCE($5, status),
           image_url = COALESCE($6, image_url),
           permissions = COALESCE($7::jsonb, permissions),
           updated_at = NOW()
       WHERE id = $8 AND business_id = $9 AND role <> 'owner'
       RETURNING id, business_id, name, email, phone, role, salary, image_url, status, permissions`,
      [
        name?.trim() || null,
        phone !== undefined ? phone.trim() : null,
        role || null,
        salary !== undefined ? Number(salary) : null,
        status || null,
        imageUrl !== undefined ? imageUrl : null,
        permissions ? JSON.stringify(permissions) : null,
        req.params.id,
        req.user.businessId,
      ],
    )
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Employee not found.' })
    }
    return res.json(result.rows[0])
  } catch (err) {
    return next(err)
  }
})

router.delete('/:id', requireOwner, async (req, res, next) => {
  try {
    const result = await query(
      `DELETE FROM users WHERE id = $1 AND business_id = $2 AND role <> 'owner' RETURNING id`,
      [req.params.id, req.user.businessId],
    )
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Employee not found.' })
    }
    return res.json({ deleted: true })
  } catch (err) {
    return next(err)
  }
})

export default router
