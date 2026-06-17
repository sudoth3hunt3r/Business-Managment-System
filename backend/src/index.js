import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'

import salesRouter from './routes/sales.js'
import purchasesRouter from './routes/purchases.js'
import customersRouter from './routes/customers.js'
import inventoryRouter from './routes/inventory.js'

const app = express()
const __dirname = path.dirname(fileURLToPath(import.meta.url))

// ── Middleware ─────────────────────────────────────────────────────────────────
app.use(express.json())
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}))

// Request logger (lightweight — no extra dependency)
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`)
  next()
})

// ── Health check ───────────────────────────────────────────────────────────────
// Lambda and API Gateway ping /health to confirm the container is live
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    bucket: process.env.S3_BUCKET || 'not-configured'
  })
})

// ── API routes ─────────────────────────────────────────────────────────────────
app.use('/api/sales',     salesRouter)
app.use('/api/purchases', purchasesRouter)
app.use('/api/customers', customersRouter)
app.use('/api/inventory', inventoryRouter)

// ── Serve React frontend ───────────────────────────────────────────────────────
// In production the React build is copied into /public by the Dockerfile.
// In local dev the Vite dev server handles the frontend separately.
const publicDir = path.join(__dirname, '../public')
app.use(express.static(publicDir))

// Any route not matched above → send index.html (React SPA routing)
app.get('*', (_req, res) => {
  const indexPath = path.join(publicDir, 'index.html')
  res.sendFile(indexPath, (err) => {
    if (err) {
      res.status(200).json({ message: 'API is running. Frontend served separately in dev mode.' })
    }
  })
})

// ── Global error handler ───────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('[ERROR]', err.message)
  if (process.env.NODE_ENV !== 'production') console.error(err.stack)
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal server error'
  })
})

// ── Start server ───────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 8080
app.listen(PORT, () => {
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`)
  console.log(`  Saree App API — port ${PORT}`)
  console.log(`  Mode: ${process.env.NODE_ENV || 'development'}`)
  console.log(`  S3 Bucket: ${process.env.S3_BUCKET || '(local mode — no S3)'}`)
  console.log(`  Region: ${process.env.AWS_REGION || 'ap-southeast-1'}`)
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`)
})
