import express from 'express'
import fs from 'fs/promises'
import { authMiddleware, isSuperAdmin } from '../utils/auth.js'

const router = express.Router()
const ADMINS_FILE = new URL('../admins.json', import.meta.url)

async function readAdmins() {
  try {
    const txt = await fs.readFile(ADMINS_FILE, 'utf8')
    // tolerate extra trailing content by extracting first JSON object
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
    return { super_admins: [], admins: [] }
  }
}

async function writeAdmins(obj) {
  const normalized = {
    super_admins: Array.isArray(obj.super_admins) ? Array.from(new Set(obj.super_admins.map(s => String(s).toLowerCase()))) : [],
    admins: Array.isArray(obj.admins) ? Array.from(new Set(obj.admins.map(s => String(s).toLowerCase()))) : []
  }
  await fs.writeFile(ADMINS_FILE, JSON.stringify(normalized, null, 2), 'utf8')
  return normalized
}

router.get('/', authMiddleware, isSuperAdmin, async (_req, res) => {
  try {
    const data = await readAdmins()
    res.json(data)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.post('/', authMiddleware, isSuperAdmin, async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase()
    const role = String(req.body?.role || 'admin').toLowerCase()
    if (!email) return res.status(400).json({ error: 'email is required' })
    if (!/^.+@.+$/.test(email)) return res.status(400).json({ error: 'invalid email' })
    const data = await readAdmins()
    if (role === 'superadmin') {
      if (!data.super_admins.includes(email)) data.super_admins.push(email)
      data.admins = data.admins.filter(a => a !== email)
    } else {
      if (!data.admins.includes(email)) data.admins.push(email)
    }
    const saved = await writeAdmins(data)
    res.json(saved)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.delete('/', authMiddleware, isSuperAdmin, async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase()
    if (!email) return res.status(400).json({ error: 'email is required' })
    const data = await readAdmins()
    data.super_admins = data.super_admins.filter(e => e !== email)
    data.admins = data.admins.filter(e => e !== email)
    const saved = await writeAdmins(data)
    res.json(saved)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

export default router
