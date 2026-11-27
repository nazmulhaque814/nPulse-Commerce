import express from 'express'
import { query } from '../db/pool.js'
import { requireAuth } from '../middleware/auth.js'

const router = express.Router()
router.use(requireAuth)

router.get('/', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT * FROM products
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
    const {
      name,
      sku,
      category,
      sellingPrice,
      unit,
      lowStockAlertQty,
      imageUrl,
    } = req.body

    if (!name?.trim() || !sku?.trim()) {
      return res
        .status(400)
        .json({ error: 'Product name and SKU are required.' })
    }

    const result = await query(
      `INSERT INTO products (
         business_id, name, sku, category, selling_price, unit, low_stock_alert_qty, image_url
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        req.user.businessId,
        name.trim(),
        sku.trim(),
        category?.trim() || 'Uncategorized',
        Number(sellingPrice || 0),
        unit || 'Piece',
        Number(lowStockAlertQty ?? 5),
        imageUrl || '',
      ],
    )
    return res.status(201).json(result.rows[0])
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'This SKU already exists.' })
    }
    return next(err)
  }
})

router.put('/:id', async (req, res, next) => {
  try {
    const {
      name,
      sku,
      category,
      sellingPrice,
      unit,
      lowStockAlertQty,
      imageUrl,
      status,
    } = req.body

    const result = await query(
      `UPDATE products
       SET name = COALESCE($1, name),
           sku = COALESCE($2, sku),
           category = COALESCE($3, category),
           selling_price = COALESCE($4, selling_price),
           unit = COALESCE($5, unit),
           low_stock_alert_qty = COALESCE($6, low_stock_alert_qty),
           image_url = COALESCE($7, image_url),
           status = COALESCE($8, status),
           updated_at = NOW()
       WHERE id = $9 AND business_id = $10
       RETURNING *`,
      [
        name?.trim() || null,
        sku?.trim() || null,
        category?.trim() || null,
        sellingPrice !== undefined ? Number(sellingPrice) : null,
        unit || null,
        lowStockAlertQty !== undefined ? Number(lowStockAlertQty) : null,
        imageUrl !== undefined ? imageUrl : null,
        status || null,
        req.params.id,
        req.user.businessId,
      ],
    )

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Product not found.' })
    }
    return res.json(result.rows[0])
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'This SKU already exists.' })
    }
    return next(err)
  }
})

router.patch('/:id/archive', async (req, res, next) => {
  try {
    const result = await query(
      `UPDATE products
       SET status = 'Inactive', updated_at = NOW()
       WHERE id = $1 AND business_id = $2
       RETURNING *`,
      [req.params.id, req.user.businessId],
    )
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Product not found.' })
    }
    return res.json(result.rows[0])
  } catch (err) {
    return next(err)
  }
})

export default router
