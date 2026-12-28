import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { User } from '../models/index.js'
import { requireAuth, signToken } from '../middleware/auth.js'

const router = Router()

function safeUser(u) {
  const obj = u.toObject ? u.toObject() : u
  delete obj.passwordHash
  return obj
}

router.post('/register', async (req, res, next) => {
  try {
    const { fullName, email, password } = req.body || {}
    if (!fullName?.trim() || !email?.trim() || !password || password.length < 8) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Provide full name, valid email, and password (8+ chars).' },
      })
    }

    const exists = await User.findOne({ email: email.toLowerCase().trim() })
    if (exists) {
      return res.status(409).json({
        error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' },
      })
    }

    const initials = fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('')

    const passwordHash = await bcrypt.hash(password, 10)
    const user = await User.create({
      fullName: fullName.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      initials: initials || 'AR',
    })

    const token = signToken(user._id)
    res.status(201).json({ token, user: safeUser(user) })
  } catch (err) {
    next(err)
  }
})

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {}
    if (!email?.trim() || !password) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Email and password are required.' },
      })
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() })
    if (!user) {
      return res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
      })
    }

    const ok = await bcrypt.compare(password, user.passwordHash)
    if (!ok) {
      return res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
      })
    }

    const token = signToken(user._id)
    res.json({ token, user: safeUser(user) })
  } catch (err) {
    next(err)
  }
})

router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: req.user })
})

/* ── Free OAuth 2.0 (Google / GitHub / Microsoft) ────────── */
const OAUTH_PROVIDERS = {
  google: {
    clientId: () => process.env.GOOGLE_CLIENT_ID?.trim(),
    clientSecret: () => process.env.GOOGLE_CLIENT_SECRET?.trim(),
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile',
  },
  github: {
    clientId: () => process.env.GITHUB_CLIENT_ID?.trim(),
    clientSecret: () => process.env.GITHUB_CLIENT_SECRET?.trim(),
    authUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    scope: 'read:user user:email',
  },
  microsoft: {
    clientId: () => process.env.MICROSOFT_CLIENT_ID?.trim(),
    clientSecret: () => process.env.MICROSOFT_CLIENT_SECRET?.trim(),
    authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    scope: 'openid email profile User.Read',
  },
}

router.get('/oauth/status', (_req, res) => {
  res.json({
    google: Boolean(OAUTH_PROVIDERS.google.clientId() && OAUTH_PROVIDERS.google.clientSecret()),
    github: Boolean(OAUTH_PROVIDERS.github.clientId() && OAUTH_PROVIDERS.github.clientSecret()),
    microsoft: Boolean(OAUTH_PROVIDERS.microsoft.clientId() && OAUTH_PROVIDERS.microsoft.clientSecret()),
  })
})

router.get('/oauth/:provider', (req, res) => {
  const provider = String(req.params.provider || '').toLowerCase()
  const cfg = OAUTH_PROVIDERS[provider]
  if (!cfg) {
    return res.status(400).json({ error: { code: 'UNKNOWN_PROVIDER', message: 'Unsupported OAuth provider.' } })
  }
  const clientId = cfg.clientId()
  const clientSecret = cfg.clientSecret()
  if (!clientId || !clientSecret) {
    return res.status(503).json({
      error: {
        code: 'OAUTH_NOT_CONFIGURED',
        message: `Add ${provider.toUpperCase()}_CLIENT_ID and ${provider.toUpperCase()}_CLIENT_SECRET in backend/.env to enable ${provider} sign-in.`,
      },
    })
  }

  const apiBase = (process.env.API_BASE_URL || 'http://localhost:5000').replace(/\/$/, '')
  const redirectUri = `${apiBase}/api/auth/oauth/${provider}/callback`
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: cfg.scope,
  })
  return res.redirect(`${cfg.authUrl}?${params.toString()}`)
})

router.get('/oauth/:provider/callback', async (req, res) => {
  const provider = String(req.params.provider || '').toLowerCase()
  const cfg = OAUTH_PROVIDERS[provider]
  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5174').replace(/\/$/, '')
  const code = String(req.query.code || '')

  if (!cfg || !code) {
    return res.redirect(`${frontendUrl}/login?oauth_error=missing_code`)
  }

  try {
    const apiBase = (process.env.API_BASE_URL || 'http://localhost:5000').replace(/\/$/, '')
    const redirectUri = `${apiBase}/api/auth/oauth/${provider}/callback`

    const tokenResp = await fetch(cfg.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        client_id: cfg.clientId(),
        client_secret: cfg.clientSecret(),
        code,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
    })

    const tokenData = await tokenResp.json()
    const accessToken = tokenData.access_token
    if (!accessToken) {
      return res.redirect(`${frontendUrl}/login?oauth_error=token_exchange_failed`)
    }

    let email = ''
    let fullName = ''

    if (provider === 'google') {
      const profile = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      }).then((r) => r.json())
      email = profile.email || ''
      fullName = profile.name || email.split('@')[0] || 'Arc User'
    } else if (provider === 'github') {
      const profile = await fetch('https://api.github.com/user', {
        headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': 'arc-app' },
      }).then((r) => r.json())
      const emails = await fetch('https://api.github.com/user/emails', {
        headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': 'arc-app' },
      }).then((r) => r.json())
      const primary = Array.isArray(emails) ? emails.find((e) => e.primary) || emails[0] : null
      email = primary?.email || profile.email || `${profile.login}@users.noreply.github.com`
      fullName = profile.name || profile.login || 'Arc User'
    } else if (provider === 'microsoft') {
      const profile = await fetch('https://graph.microsoft.com/v1.0/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
      }).then((r) => r.json())
      email = profile.mail || profile.userPrincipalName || ''
      fullName = profile.displayName || email.split('@')[0] || 'Arc User'
    }

    if (!email) {
      return res.redirect(`${frontendUrl}/login?oauth_error=no_email`)
    }

    const normalizedEmail = email.toLowerCase().trim()
    let user = await User.findOne({ email: normalizedEmail })
    if (!user) {
      const initials = fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('')
      const randomPasswordHash = await bcrypt.hash(`oauth-${provider}-${Date.now()}-${Math.random()}`, 10)
      user = await User.create({
        fullName: fullName.trim(),
        email: normalizedEmail,
        passwordHash: randomPasswordHash,
        initials: initials || 'AR',
      })
    }

    const token = signToken(user._id)
    return res.redirect(`${frontendUrl}/login?token=${encodeURIComponent(token)}`)
  } catch (err) {
    console.error(`[oauth:${provider}] error`, err)
    return res.redirect(`${frontendUrl}/login?oauth_error=server_error`)
  }
})

export default router
