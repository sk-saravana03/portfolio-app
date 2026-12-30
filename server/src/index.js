import fs from 'node:fs/promises'
import http from 'node:http'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import multer from 'multer'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { rateLimit } from 'express-rate-limit'
import { Server } from 'socket.io'
import { v2 as cloudinary } from 'cloudinary'
import { createStore } from './store.js'
import { clean } from './validate.js'
import dns from 'node:dns'
dns.setServers(['8.8.8.8', '1.1.1.1'])

const { ADMIN_EMAIL, ADMIN_PASSWORD_HASH, JWT_SECRET, MONGO_URI, CLOUDINARY_URL, RESEND_API_KEY, NOTIFY_EMAIL, NODE_ENV, PORT = 4000 } = process.env
const origins = (process.env.ORIGINS || 'http://localhost:5173,http://localhost:5174').split(',').map((s) => s.trim())

if (!ADMIN_EMAIL || !ADMIN_PASSWORD_HASH || !JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('Set ADMIN_EMAIL, ADMIN_PASSWORD_HASH and a JWT_SECRET of 32+ characters in .env'); process.exit(1)
}
if (NODE_ENV === 'production' && (!MONGO_URI || !CLOUDINARY_URL)) {
  console.error('Production needs MONGO_URI and CLOUDINARY_URL'); process.exit(1)
}

const store = await createStore(MONGO_URI)
const app = express()
const server = http.createServer(app)
const io = new Server(server, { cors: { origin: origins } })
const uploads = fileURLToPath(new URL('../uploads', import.meta.url))
await fs.mkdir(uploads, { recursive: true })

app.set('trust proxy', 1)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, contentSecurityPolicy: { directives: { frameAncestors: ["'self'", ...origins] } }, frameguard: false }))
app.use(cors({ origin: origins }))
app.use(express.json({ limit: '500kb' }))
app.use('/files', (req, res, next) => { if ('download' in req.query) res.attachment('Saravanakumar-M-Resume.pdf'); next() })
app.use('/files', express.static(fileURLToPath(new URL('../public', import.meta.url))), express.static(uploads))

const admin = (req, res, next) => {
  try {
    jwt.verify(req.headers.authorization?.split(' ')[1], JWT_SECRET, { algorithms: ['HS256'] })
    next()
  } catch { res.status(401).json({ error: 'Please log in again.' }) }
}
const limit = (max) => rateLimit({ windowMs: 15 * 60 * 1000, limit: max, message: { error: 'Too many attempts. Try again in 15 minutes.' } })

app.post('/api/login', limit(10), async (req, res) => {
  const { email, password } = req.body ?? {}
  const passwordOk = await bcrypt.compare(String(password ?? ''), ADMIN_PASSWORD_HASH)
  if (!passwordOk || String(email).toLowerCase() !== ADMIN_EMAIL.toLowerCase()) return res.status(401).json({ error: 'Wrong email or password.' })
  res.json({ token: jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '8h' }) })
})

app.get('/api/content', async (req, res) => res.json(await store.getContent()))
app.put('/api/content', admin, async (req, res) => {
  const content = clean(req.body)
  await store.saveContent(content)
  io.emit('content', content)
  res.json(content)
})

// File type is decided from the file's first bytes, not its name.
const kind = (b) =>
  b.subarray(0, 4).toString() === '%PDF' ? 'pdf'
  : b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'png'
  : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpg'
  : b.subarray(8, 12).toString() === 'WEBP' ? 'webp' : null
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } })

app.post('/api/upload', admin, upload.single('file'), async (req, res) => {
  const ext = req.file && kind(req.file.buffer)
  if (!ext) return res.status(400).json({ error: 'Use a PDF, PNG, JPG or WEBP file.' })
  const name = `${crypto.randomUUID()}.${ext}`
  if (!CLOUDINARY_URL) {
    await fs.writeFile(`${uploads}/${name}`, req.file.buffer)
    return res.json({ url: `/files/${name}` })
  }
  const result = await new Promise((ok, fail) => {
    cloudinary.uploader.upload_stream({ folder: 'portfolio', public_id: name.split('.')[0], resource_type: 'image' }, (e, r) => (e ? fail(e) : ok(r))).end(req.file.buffer)
  })
  res.json({ url: result.secure_url })
})

async function notify({ name, email, message }) {
  if (!RESEND_API_KEY || !NOTIFY_EMAIL) return
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'Portfolio <onboarding@resend.dev>', to: NOTIFY_EMAIL, reply_to: email, subject: `Portfolio message from ${name}`, text: `${message}\n\n${name} <${email}>` }),
  })
  if (!r.ok) console.error('Email failed with status', r.status)
}

app.post('/api/messages', limit(5), async (req, res) => {
  const m = Object.fromEntries(['name', 'email', 'message'].map((k) => [k, String(req.body?.[k] ?? '').trim()]))
  if (!m.name || m.name.length > 80 || m.email.length > 120 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(m.email) || !m.message || m.message.length > 2000)
    return res.status(400).json({ error: 'Enter your name, a valid email and a message.' })
  await store.addMessage(m)
  io.emit('message') // no message text is broadcast
  notify(m).catch((e) => console.error('Email failed:', e.message))
  res.status(201).json({ ok: true })
})
app.get('/api/messages', admin, async (req, res) => res.json(await store.listMessages()))
app.delete('/api/messages/:id', admin, async (req, res) => { await store.deleteMessage(req.params.id); res.json({ ok: true }) })

app.use((err, req, res, next) => {
  console.error(err.message)
  res.status(err instanceof multer.MulterError ? 400 : 500).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File is over 5 MB.' : 'Something went wrong. Try again.' })
})
server.listen(PORT, () => console.log(`API on http://localhost:${PORT}`))
