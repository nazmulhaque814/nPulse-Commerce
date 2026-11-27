import express from 'express'
import { query } from '../db/pool.js'
import { requireAuth, requirePlatformAdmin } from '../middleware/auth.js'

const router = express.Router()
router.use(requireAuth, requirePlatformAdmin)

router.get('/overview', async (_req, res, next) => {
  try {
    const [bizRes, userRes, orderRes] = await Promise.all([
      query(
        `SELECT
           COUNT(*)::int AS total_businesses,
           COUNT(*) FILTER (WHERE plan = 'premium')::int AS premium_count,
           COUNT(*) FILTER (WHERE plan = 'free')::int AS free_count
         FROM businesses`,
      ),
      query('SELECT COUNT(*)::int AS total_users FROM users'),
      query(
        'SELECT COUNT(*)::int AS total_orders FROM orders WHERE is_deleted = FALSE',
      ),
    ])

    return res.json({
      totalBusinesses: bizRes.rows[0].total_businesses,
      premiumBusinesses: bizRes.rows[0].premium_count,
      freeBusinesses: bizRes.rows[0].free_count,
      totalUsers: userRes.rows[0].total_users,
      totalOrders: orderRes.rows[0].total_orders,
    })
  } catch (err) {
    return next(err)
  }
})

router.get('/businesses', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT
         b.*,
         COUNT(DISTINCT u.id)::int AS user_count,
         COUNT(DISTINCT o.id)::int AS order_count
       FROM businesses b
       LEFT JOIN users u ON u.business_id = b.id
       LEFT JOIN orders o ON o.business_id = b.id AND o.is_deleted = FALSE
       GROUP BY b.id
       ORDER BY b.created_at DESC`,
    )
    return res.json(result.rows)
  } catch (err) {
    return next(err)
  }
})

router.patch('/businesses/:id/plan', async (req, res, next) => {
  try {
    const { plan, subscriptionStatus } = req.body
    const result = await query(
      `UPDATE businesses
       SET plan = COALESCE($1, plan),
           subscription_status = COALESCE($2, subscription_status),
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [plan || null, subscriptionStatus || null, req.params.id],
    )
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Business not found.' })
    }
    return res.json(result.rows[0])
  } catch (err) {
    return next(err)
  }
})

export default router
