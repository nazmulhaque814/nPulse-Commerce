import crypto from 'node:crypto'
import express from 'express'
import bcrypt from 'bcryptjs'
import { query, withTransaction } from '../db/pool.js'
import { requireAuth, signToken } from '../middleware/auth.js'
import { sendOtpEmail } from '../services/emailService.js'

const router = express.Router()

function hashOtp(code) {
  return crypto.createHash('sha256').update(String(code)).digest('hex')
}

async function createAndSendOtp(email, purpose) {
  const code = String(crypto.randomInt(100000, 1000000))
  const codeHash = hashOtp(code)

  await query(
    `INSERT INTO otp_codes (email, purpose, code_hash, expires_at)
     VALUES ($1, $2, $3, NOW() + INTERVAL '5 minutes')`,
    [email, purpose, codeHash],
  )

  return sendOtpEmail({ to: email, code, purpose })
}

async function verifyOtpCode(email, purpose, rawCode) {
  const res = await query(
    `SELECT * FROM otp_codes
     WHERE email = $1 AND purpose = $2 AND used = FALSE
     ORDER BY created_at DESC
     LIMIT 1`,
    [email, purpose],
  )

  if (res.rowCount === 0) {
    return { ok: false, status: 400, error: 'No active OTP found. Please request a new code.' }
  }

  const record = res.rows[0]

  if (new Date(record.expires_at).getTime() < Date.now()) {
    await query('UPDATE otp_codes SET used = TRUE WHERE id = $1', [record.id])
    return { ok: false, status: 400, error: 'OTP expired (5-minute limit). Please request a new code.' }
  }

  if (record.attempts >= 5) {
    await query('UPDATE otp_codes SET used = TRUE WHERE id = $1', [record.id])
    return { ok: false, status: 429, error: 'Too many failed attempts. Please request a new code.' }
  }

  if (hashOtp(String(rawCode || '').trim()) !== record.code_hash) {
    const nextAttempts = record.attempts + 1
    await query('UPDATE otp_codes SET attempts = $1 WHERE id = $2', [
      nextAttempts,
      record.id,
    ])
    const remaining = Math.max(0, 5 - nextAttempts)
    return {
      ok: false,
      status: 400,
      error: `Invalid OTP code. ${remaining} attempt(s) remaining.`,
    }
  }

  await query('UPDATE otp_codes SET used = TRUE WHERE id = $1', [record.id])
  return { ok: true }
}

router.post('/register', async (req, res, next) => {
  try {
    const { businessName, ownerName, email, phone, password } = req.body

    if (!businessName?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        error: 'Business name, email, and password are required.',
      })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const existing = await query('SELECT id FROM users WHERE email = $1', [
      normalizedEmail,
    ])
    if (existing.rowCount > 0) {
      return res.status(409).json({ error: 'Email already registered.' })
    }

    const passwordHash = await bcrypt.hash(password, 10)

    const result = await withTransaction(async (client) => {
      const bizRes = await client.query(
        `INSERT INTO businesses (name, owner_name, phone, email)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [
          businessName.trim(),
          ownerName?.trim() || 'Business Owner',
          phone?.trim() || '',
          normalizedEmail,
        ],
      )
      const business = bizRes.rows[0]

      const userRes = await client.query(
        `INSERT INTO users (
           business_id, name, email, phone, password_hash, role, permissions
         )
         VALUES ($1, $2, $3, $4, $5, 'owner', $6::jsonb)
         RETURNING id, business_id, name, email, phone, role, permissions, status`,
        [
          business.id,
          ownerName?.trim() || 'Business Owner',
          normalizedEmail,
          phone?.trim() || '',
          passwordHash,
          JSON.stringify({
            canCreateOrders: true,
            canManageInventory: true,
            canViewPurchaseCost: true,
            canViewFinance: true,
          }),
        ],
      )

      return { business, user: userRes.rows[0] }
    })

    const token = signToken(result.user)
    return res.status(201).json({
      token,
      user: result.user,
      business: result.business,
    })
  } catch (err) {
    return next(err)
  }
})

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body
    if (!email?.trim() || !password) {
      return res
        .status(400)
        .json({ error: 'Email and password are required.' })
    }

    const userRes = await query(
      `SELECT id, business_id, name, email, phone, password_hash, role, permissions, status
       FROM users WHERE email = $1`,
      [email.trim().toLowerCase()],
    )

    if (userRes.rowCount === 0) {
      return res.status(401).json({ error: 'Invalid credentials.' })
    }

    const user = userRes.rows[0]
    if (user.status !== 'Active') {
      return res.status(403).json({ error: 'Account is inactive.' })
    }

    const valid = await bcrypt.compare(password, user.password_hash)
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials.' })
    }

    let business = null
    if (user.business_id) {
      const bizRes = await query('SELECT * FROM businesses WHERE id = $1', [
        user.business_id,
      ])
      business = bizRes.rows[0] || null
    }

    const safeUser = {
      id: user.id,
      business_id: user.business_id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      permissions: user.permissions,
    }

    const token = signToken(safeUser)
    return res.json({ token, user: safeUser, business })
  } catch (err) {
    return next(err)
  }
})

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const userRes = await query(
      `SELECT id, business_id, name, email, phone, role, permissions, status
       FROM users WHERE id = $1`,
      [req.user.userId],
    )
    if (userRes.rowCount === 0) {
      return res.status(404).json({ error: 'User not found.' })
    }
    const user = userRes.rows[0]
    let business = null
    if (user.business_id) {
      const bizRes = await query('SELECT * FROM businesses WHERE id = $1', [
        user.business_id,
      ])
      business = bizRes.rows[0] || null
    }
    return res.json({ user, business })
  } catch (err) {
    return next(err)
  }
})

router.post('/founder-google', async (req, res, next) => {
  try {
    const allowedEmail = (
      process.env.FOUNDER_EMAIL || 'nazmulhaquesagor814@gmail.com'
    )
      .trim()
      .toLowerCase()
    const googleClientId = (process.env.GOOGLE_CLIENT_ID || '').trim()

    const { idToken, email } = req.body || {}
    let verifiedEmail = ''
    let verifiedName = 'Founder (Platform Owner)'

    if (googleClientId) {
      if (!idToken) {
        return res
          .status(400)
          .json({ error: 'Google ID token is required.' })
      }

      const googleRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      )
      if (!googleRes.ok) {
        return res.status(401).json({ error: 'Invalid Google token.' })
      }

      const payload = await googleRes.json()
      if (
        payload.aud !== googleClientId ||
        String(payload.email_verified) !== 'true'
      ) {
        return res
          .status(401)
          .json({ error: 'Google account verification failed.' })
      }

      verifiedEmail = String(payload.email || '').trim().toLowerCase()
      verifiedName = payload.name || verifiedName
    } else {
      verifiedEmail = String(email || '').trim().toLowerCase()
    }

    if (!verifiedEmail || verifiedEmail !== allowedEmail) {
      return res.status(403).json({
        error: 'Access denied. Only the authorized Founder Gmail can sign in.',
      })
    }

    const founderUser = {
      id: 'founder-owner',
      business_id: null,
      name: verifiedName,
      email: verifiedEmail,
      role: 'platform_admin',
      permissions: {
        canCreateOrders: true,
        canManageInventory: true,
        canViewPurchaseCost: true,
        canViewFinance: true,
      },
    }

    const token = signToken(founderUser)
    return res.json({ token, user: founderUser })
  } catch (err) {
    return next(err)
  }
})

router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase()
    if (!email) {
      return res.status(400).json({ error: 'Email address is required.' })
    }

    const userRes = await query('SELECT id FROM users WHERE email = $1', [email])
    if (userRes.rowCount === 0) {
      return res.status(404).json({ error: 'No account found with this email.' })
    }

    const delivery = await createAndSendOtp(email, 'reset_password')
    return res.json({
      sent: true,
      expiresInMinutes: 5,
      message: delivery.delivered
        ? 'A 6-digit OTP code has been sent to your email (valid for 5 minutes).'
        : 'OTP generated (check backend terminal for code since SMTP is not configured yet).',
    })
  } catch (err) {
    return next(err)
  }
})

router.post('/reset-password', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase()
    const code = String(req.body?.code || '').trim()
    const newPassword = String(req.body?.newPassword || '')

    if (!email || !code || newPassword.length < 6) {
      return res.status(400).json({
        error: 'Email, 6-digit OTP code, and new password (min 6 chars) are required.',
      })
    }

    const check = await verifyOtpCode(email, 'reset_password', code)
    if (!check.ok) {
      return res.status(check.status).json({ error: check.error })
    }

    const passwordHash = await bcrypt.hash(newPassword, 10)
    await query(
      `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE email = $2`,
      [passwordHash, email],
    )

    return res.json({ updated: true, message: 'Password updated successfully.' })
  } catch (err) {
    return next(err)
  }
})

router.post('/founder-otp/request', async (req, res, next) => {
  try {
    const allowedEmail = (
      process.env.FOUNDER_EMAIL || 'nazmulhaquesagor814@gmail.com'
    )
      .trim()
      .toLowerCase()
    const email = String(req.body?.email || '').trim().toLowerCase()

    if (!email || email !== allowedEmail) {
      return res.status(403).json({
        error: 'Access denied. Only the authorized Founder Gmail can request an OTP.',
      })
    }

    const delivery = await createAndSendOtp(email, 'founder_login')
    return res.json({
      sent: true,
      expiresInMinutes: 5,
      message: delivery.delivered
        ? 'A 6-digit login OTP has been sent to your Founder Gmail (valid for 5 minutes).'
        : 'Founder OTP generated (check backend terminal since SMTP is not configured yet).',
    })
  } catch (err) {
    return next(err)
  }
})

router.post('/founder-otp/verify', async (req, res, next) => {
  try {
    const allowedEmail = (
      process.env.FOUNDER_EMAIL || 'nazmulhaquesagor814@gmail.com'
    )
      .trim()
      .toLowerCase()
    const email = String(req.body?.email || '').trim().toLowerCase()
    const code = String(req.body?.code || '').trim()

    if (!email || email !== allowedEmail) {
      return res.status(403).json({
        error: 'Access denied. Only the authorized Founder Gmail can sign in.',
      })
    }

    const check = await verifyOtpCode(email, 'founder_login', code)
    if (!check.ok) {
      return res.status(check.status).json({ error: check.error })
    }

    const founderUser = {
      id: 'founder-owner',
      business_id: null,
      name: 'Founder (Platform Owner)',
      email,
      role: 'platform_admin',
      permissions: {
        canCreateOrders: true,
        canManageInventory: true,
        canViewPurchaseCost: true,
        canViewFinance: true,
      },
    }

    const token = signToken(founderUser)
    return res.json({ token, user: founderUser })
  } catch (err) {
    return next(err)
  }
})

export default router
