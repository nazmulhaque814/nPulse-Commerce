import jwt from 'jsonwebtoken'

const JWT_SECRET =
  process.env.JWT_SECRET || 'dev-npulse-secret-change-in-production'

export function signToken(user) {
  return jwt.sign(
    {
      userId: user.id,
      businessId: user.business_id,
      role: user.role,
      permissions: user.permissions || {},
      name: user.name,
    },
    JWT_SECRET,
    { expiresIn: '7d' },
  )
}

export function canViewCost(user) {
  if (!user) return false
  if (user.role === 'owner' || user.role === 'platform_admin') return true
  return Boolean(user.permissions?.canViewPurchaseCost)
}

export function canViewFinance(user) {
  if (!user) return false
  if (user.role === 'owner' || user.role === 'platform_admin') return true
  return Boolean(user.permissions?.canViewFinance)
}

export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || ''
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : null

  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' })
  }

  try {
    req.user = jwt.verify(token, JWT_SECRET)
    return next()
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token.' })
  }
}

export function requireOwner(req, res, next) {
  if (req.user?.role !== 'owner') {
    return res
      .status(403)
      .json({ error: 'Business Owner access required.' })
  }
  return next()
}

export function requireFinanceAccess(req, res, next) {
  if (!canViewFinance(req.user)) {
    return res
      .status(403)
      .json({ error: 'Finance access is restricted.' })
  }
  return next()
}

export function requirePlatformAdmin(req, res, next) {
  if (req.user?.role !== 'platform_admin') {
    return res
      .status(403)
      .json({ error: 'Platform Admin access required.' })
  }
  return next()
}
