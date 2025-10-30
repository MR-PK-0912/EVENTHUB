import express from 'express'
import jwt from 'jsonwebtoken'
import { OAuth2Client } from 'google-auth-library'
import fs from 'fs/promises'

const router = express.Router()

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey'

async function loadAdmins() {
  try {
    const txt = await fs.readFile(new URL('../admins.json', import.meta.url), 'utf8')
    let parsed
    try {
      parsed = JSON.parse(txt)
    } catch (e) {
      const m = txt.match(/\{[\s\S]*?\}/)
      if (m) parsed = JSON.parse(m[0])
      else parsed = {}
    }
    return {
      super_admins: Array.isArray(parsed.super_admins) ? parsed.super_admins.map(s => String(s).toLowerCase()) : (Array.isArray(parsed.superAdmins) ? parsed.superAdmins.map(s => String(s).toLowerCase()) : []),
      admins: Array.isArray(parsed.admins) ? parsed.admins.map(s => String(s).toLowerCase()) : []
    }
  } catch (e) {
    // fallback to env vars
    const superSingle = (process.env.SUPER_ADMIN_EMAIL || '').toLowerCase()
    const superList = (process.env.SUPER_ADMIN_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean)
    const single = (process.env.ADMIN_EMAIL || '').toLowerCase()
    const list = (process.env.ADMIN_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean)
    return { super_admins: [superSingle].concat(superList).filter(Boolean), admins: [single].concat(list).filter(Boolean) }
  }
}

router.post('/google', async (req, res) => {
  try {
    const { credential } = req.body
    console.log('[AUTH] /google request', { hasCredential: !!credential, ip: req.ip, ua: req.headers['user-agent'] })
    if (!credential) return res.status(400).json({ error: 'credential is required' })
    const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || ''
    if (!GOOGLE_CLIENT_ID) return res.status(500).json({ error: 'GOOGLE_CLIENT_ID not configured on server' })
    const oAuthClient = new OAuth2Client(GOOGLE_CLIENT_ID)

    const ticket = await oAuthClient.verifyIdToken({ idToken: credential, audience: GOOGLE_CLIENT_ID })
    console.log('[AUTH] ticket', ticket)
    console.log('[AUTH] payload', ticket.getPayload())
    const payload = ticket.getPayload()
    if (!payload || !payload.email) return res.status(401).json({ error: 'Invalid Google token' })

  const emailLc = (payload.email || '').toLowerCase()
  const { super_admins, admins } = await loadAdmins()
  const isSuperAdmin = (Array.isArray(super_admins) && super_admins.includes(emailLc))
  const isAdmin = (Array.isArray(admins) && admins.includes(emailLc))

    const user = {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      picture: payload.picture,
      role: isSuperAdmin ? 'superadmin' : (isAdmin ? 'admin' : 'student')
    }

    const token = jwt.sign({ user }, JWT_SECRET, { expiresIn: '7d' })
    console.log('[AUTH] success', { email: user.email, role: user.role })
    res.json({ token, user })
  } catch (err) {
    console.error('[AUTH] error', err?.stack || err)
    res.status(401).json({ error: 'Google authentication failed', details: err.message })
  }
})

// Return current user info from token
router.get('/me', (req, res) => {
  try {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    if (!token) return res.status(401).json({ error: 'Unauthorized' })
    const payload = jwt.verify(token, JWT_SECRET)
    res.json(payload.user || payload)
  } catch {
    res.status(401).json({ error: 'Unauthorized' })
  }
})


export async function handleGoogleAuth(req, res) {
  const { credential } = req.body
  if (!credential) return res.status(400).send({ error: 'missing-credential' })

  try {
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID)
    const ticket = await client.verifyIdToken({
      idToken: credential,          // the ID token sent from frontend
      audience: process.env.GOOGLE_CLIENT_ID,           // must match token's "aud"
    })
    const payload = ticket.getPayload()
    const emailLc = (payload.email || '').toLowerCase()
    const { admins } = await loadAdmins()
    const isAdmin = Array.isArray(admins) && admins.includes(emailLc)
    const user = {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      picture: payload.picture,
      role: isAdmin ? 'admin' : 'student'
    }

    const token = jwt.sign({ user }, JWT_SECRET, { expiresIn: '7d' })
    console.log('[AUTH] success', { email: user.email, role: user.role })
    res.status(200).send({ ok: true, payload })
  } catch (err) {
    console.error('[AUTH] error', err)
    res.status(401).send({ error: 'invalid-id-token' })
  }
}

export default router
