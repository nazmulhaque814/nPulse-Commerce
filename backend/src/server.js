import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { initSchema, query } from './db/pool.js'
import authRoutes from './routes/authRoutes.js'
import productRoutes from './routes/productRoutes.js'
import batchRoutes from './routes/batchRoutes.js'
import orderRoutes from './routes/orderRoutes.js'
import customerRoutes from './routes/customerRoutes.js'
import employeeRoutes from './routes/employeeRoutes.js'
import financeRoutes from './routes/financeRoutes.js'
import settingsRoutes from './routes/settingsRoutes.js'
import adminRoutes from './routes/adminRoutes.js'

const app = express()
const PORT = process.env.PORT || 5000

app.use(helmet())
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
  }),
)
app.use(express.json({ limit: '10mb' }))

app.get('/api/health', async (_req, res) => {
  try {
    await query('SELECT 1')
    res.json({ ok: true, database: 'connected' })
  } catch (err) {
    res.status(503).json({ ok: false, database: 'disconnected', error: err.message })
  }
})

app.use('/api/auth', authRoutes)
app.use('/api/products', productRoutes)
app.use('/api/batches', batchRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/customers', customerRoutes)
app.use('/api/employees', employeeRoutes)
app.use('/api/finance', financeRoutes)
app.use('/api/settings', settingsRoutes)
app.use('/api/admin', adminRoutes)

app.use((err, _req, res, _next) => {
  console.error(err)
  res.status(500).json({ error: 'Internal server error.' })
})

async function start() {
  if (process.env.AUTO_INIT_SCHEMA === 'true') {
    await initSchema()
    console.log('PostgreSQL schema initialized.')
  }

  app.listen(PORT, () => {
    console.log(`nPulse Commerce backend running on http://localhost:${PORT}`)
  })
}

start()
