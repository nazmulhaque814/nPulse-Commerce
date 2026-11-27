import express from 'express'
import { query } from '../db/pool.js'
import { requireAuth, requireFinanceAccess } from '../middleware/auth.js'

const router = express.Router()
router.use(requireAuth, requireFinanceAccess)

router.get('/summary', async (req, res, next) => {
  try {
    const bizId = req.user.businessId
    const [ordersRes, incomeRes, expenseRes] = await Promise.all([
      query(
        `SELECT
           COALESCE(SUM(CASE WHEN status = 'Completed' THEN amount ELSE 0 END), 0) AS total_sales,
           COALESCE(SUM(CASE WHEN status = 'Completed' AND unit_cost_snapshot IS NOT NULL THEN unit_cost_snapshot * quantity ELSE 0 END), 0) AS total_cogs,
           COALESCE(SUM(CASE WHEN status <> 'Cancelled' THEN due_amount ELSE 0 END), 0) AS total_receivable
         FROM orders
         WHERE business_id = $1 AND is_deleted = FALSE`,
        [bizId],
      ),
      query(
        `SELECT COALESCE(SUM(amount), 0) AS other_income
         FROM income_entries WHERE business_id = $1`,
        [bizId],
      ),
      query(
        `SELECT COALESCE(SUM(amount), 0) AS operating_expenses
         FROM expense_entries WHERE business_id = $1`,
        [bizId],
      ),
    ])

    const sales = Number(ordersRes.rows[0].total_sales)
    const cogs = Number(ordersRes.rows[0].total_cogs)
    const receivable = Number(ordersRes.rows[0].total_receivable)
    const otherIncome = Number(incomeRes.rows[0].other_income)
    const operatingExpenses = Number(expenseRes.rows[0].operating_expenses)

    return res.json({
      totalIncome: sales + otherIncome,
      totalSales: sales,
      otherIncome,
      cogs,
      operatingExpenses,
      totalExpenses: cogs + operatingExpenses,
      netProfit: sales + otherIncome - (cogs + operatingExpenses),
      receivable,
    })
  } catch (err) {
    return next(err)
  }
})

router.get('/income', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT * FROM income_entries WHERE business_id = $1 ORDER BY entry_date DESC, created_at DESC`,
      [req.user.businessId],
    )
    return res.json(result.rows)
  } catch (err) {
    return next(err)
  }
})

router.post('/income', async (req, res, next) => {
  try {
    const { source, amount, date, notes } = req.body
    if (!source?.trim() || Number(amount) <= 0) {
      return res.status(400).json({ error: 'Valid source and amount required.' })
    }
    const result = await query(
      `INSERT INTO income_entries (business_id, source, amount, entry_date, notes)
       VALUES ($1, $2, $3, COALESCE($4::date, CURRENT_DATE), $5)
       RETURNING *`,
      [
        req.user.businessId,
        source.trim(),
        Number(amount),
        date || null,
        notes?.trim() || '',
      ],
    )
    return res.status(201).json(result.rows[0])
  } catch (err) {
    return next(err)
  }
})

router.get('/expenses', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT * FROM expense_entries WHERE business_id = $1 ORDER BY entry_date DESC, created_at DESC`,
      [req.user.businessId],
    )
    return res.json(result.rows)
  } catch (err) {
    return next(err)
  }
})

router.post('/expenses', async (req, res, next) => {
  try {
    const { title, category, amount, date, employeeName, notes } = req.body
    if (!title?.trim() || Number(amount) <= 0) {
      return res.status(400).json({ error: 'Valid title and amount required.' })
    }
    const result = await query(
      `INSERT INTO expense_entries (business_id, title, category, amount, entry_date, employee_name, notes)
       VALUES ($1, $2, $3, $4, COALESCE($5::date, CURRENT_DATE), $6, $7)
       RETURNING *`,
      [
        req.user.businessId,
        title.trim(),
        category || 'Operations',
        Number(amount),
        date || null,
        employeeName?.trim() || '',
        notes?.trim() || '',
      ],
    )
    return res.status(201).json(result.rows[0])
  } catch (err) {
    return next(err)
  }
})

router.delete('/expenses/:id', async (req, res, next) => {
  try {
    const result = await query(
      'DELETE FROM expense_entries WHERE id = $1 AND business_id = $2 RETURNING id',
      [req.params.id, req.user.businessId],
    )
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Expense not found.' })
    }
    return res.json({ deleted: true })
  } catch (err) {
    return next(err)
  }
})

export default router
