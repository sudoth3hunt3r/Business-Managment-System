/**
 * routes/purchases.js
 *
 * POST /api/purchases        — record a new purchase
 * GET  /api/purchases        — list purchases (optional ?year=&month= filters)
 * GET  /api/purchases/summary — total spend summary
 */

import { Router } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { putRecord, listRecords } from '../lib/s3.js'
import { updateInventory } from './inventory.js'

const router = Router()

// ── Validation ─────────────────────────────────────────────────────────────────
function validatePurchase(body) {
  const required = ['supplierName', 'sareeType', 'quantity', 'costPerUnit']
  const missing  = required.filter(f => body[f] === undefined || body[f] === '')
  if (missing.length) throw Object.assign(new Error(`Missing fields: ${missing.join(', ')}`), { status: 400 })

  const PAYMENT_STATUSES = ['paid', 'partial', 'pending']
  if (body.paymentStatus && !PAYMENT_STATUSES.includes(body.paymentStatus)) {
    throw Object.assign(new Error(`paymentStatus must be one of: ${PAYMENT_STATUSES.join(', ')}`), { status: 400 })
  }
  if (body.quantity < 1)    throw Object.assign(new Error('quantity must be ≥ 1'), { status: 400 })
  if (body.costPerUnit < 0) throw Object.assign(new Error('costPerUnit must be ≥ 0'), { status: 400 })
}

// ── POST /api/purchases ────────────────────────────────────────────────────────
router.post('/', async (req, res, next) => {
  try {
    validatePurchase(req.body)

    const {
      supplierName,
      sareeType,
      quantity,
      costPerUnit,
      transportCost = 0,
      paymentStatus = 'paid',
      purchaseDate,
      notes = ''
    } = req.body

    const id              = uuidv4()
    const subtotal        = quantity * costPerUnit
    const totalCost       = subtotal + transportCost
    const costPerUnitFull = totalCost / quantity   // includes transport spread across units

    const record = {
      id,
      type: 'purchase',
      supplierName,
      sareeType,
      quantity,
      costPerUnit,
      transportCost,
      subtotal,
      totalCost,
      costPerUnitFull: parseFloat(costPerUnitFull.toFixed(2)),
      paymentStatus,
      purchaseDate: purchaseDate || new Date().toISOString().split('T')[0],
      notes,
      createdAt: new Date().toISOString()
    }

    const key = await putRecord('purchases', id, record)
    await updateInventory(sareeType, quantity, costPerUnitFull)

    res.status(201).json({ success: true, id, key, data: record })
  } catch (err) {
    next(err)
  }
})

// ── GET /api/purchases ─────────────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const { year, month, supplierName, sareeType, paymentStatus } = req.query
    let records = await listRecords('purchases', {
      year:  year  ? parseInt(year)  : undefined,
      month: month ? parseInt(month) : undefined
    })

    if (supplierName)   records = records.filter(r => r.supplierName.toLowerCase().includes(supplierName.toLowerCase()))
    if (sareeType)      records = records.filter(r => r.sareeType === sareeType)
    if (paymentStatus)  records = records.filter(r => r.paymentStatus === paymentStatus)

    records.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

    res.json({ success: true, count: records.length, data: records })
  } catch (err) {
    next(err)
  }
})

// ── GET /api/purchases/summary ─────────────────────────────────────────────────
router.get('/summary', async (req, res, next) => {
  try {
    const now   = new Date()
    const year  = parseInt(req.query.year  || now.getFullYear())
    const month = parseInt(req.query.month || now.getMonth() + 1)

    const records = await listRecords('purchases', { year, month })

    const totalSpend     = records.reduce((s, r) => s + r.totalCost,    0)
    const totalUnits     = records.reduce((s, r) => s + r.quantity,     0)
    const pendingPayment = records.filter(r => r.paymentStatus !== 'paid').reduce((s, r) => s + r.totalCost, 0)

    const bySupplier = records.reduce((acc, r) => {
      acc[r.supplierName] = (acc[r.supplierName] || 0) + r.totalCost
      return acc
    }, {})

    const bySareeType = records.reduce((acc, r) => {
      acc[r.sareeType] = (acc[r.sareeType] || 0) + r.quantity
      return acc
    }, {})

    res.json({
      success: true,
      period:  { year, month },
      summary: {
        totalPurchases:  records.length,
        totalSpend,
        totalUnits,
        pendingPayment
      },
      bySupplier,
      bySareeType
    })
  } catch (err) {
    next(err)
  }
})

export default router
