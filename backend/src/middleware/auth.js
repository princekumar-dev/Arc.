import jwt from 'jsonwebtoken'
import { User } from '../models/index.js'

const JWT_SECRET = () => process.env.JWT_SECRET || 'arc-dev-secret-change-in-production'

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, JWT_SECRET(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  })
}

/**
 * Strict production JWT authentication middleware.
 * Every protected route requires a valid `Authorization: Bearer <token>`.
 */
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: { code: 'UNAUTHORIZED', message: 'Authentication required. Please sign in.' },
      })
    }
    const token = authHeader.slice(7).trim()
    const decoded = jwt.verify(token, JWT_SECRET())
    const user = await User.findById(decoded.sub).select('-passwordHash')
    if (!user) {
      return res.status(401).json({
        error: { code: 'UNAUTHORIZED', message: 'Account no longer exists.' },
      })
    }
    req.user = user
    return next()
  } catch {
    return res.status(401).json({
      error: { code: 'INVALID_TOKEN', message: 'Invalid or expired session. Please sign in again.' },
    })
  }
}

/* Alias kept for router imports — enforces real auth in production */
export const resolveUser = requireAuth
