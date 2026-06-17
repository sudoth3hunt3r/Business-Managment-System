/**
 * routes/sales.js
 *
 * POST /api/sales        — record a new sale
 * GET  /api/sales        — list sales (optional ?year=&month= filters)
 * GET  /api/sales/summary — revenue/profit summary for current month
 */

import { Router } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { putRecord, listRecords } from '../lib/s3.js'
import { updateInventory } from './inventory.js'

const router = Router()

// ── Validation helper ──────────────────────────────────────────────────────────
function validateSale(body) {
  const required = ['customerName', 'channel', 'sareeType', 'quantity', 'salePricePerUnit', 'costPricePerUnit']
  const missing  = required.filter(f => body[f] === undefined || body[f] === '')
  if (missing.length) throw Object.assign(new Error(`Missing fields: ${missing.join(', ')}`), { status: 400 })

  const CHANNELS = ['peer', 'school', 'facebook', 'website']
  if (!CHANNELS.includes(body.channel)) {
    throw Object.assign(new Error(`channel must be one of: ${CHANNELS.join(', ')}`), { status: 400 })
  }
  if (body.quantity < 1) throw Object.assign(new Error('quantity must be ≥ 1'), { status: 400 })
  if (body.salePricePerUnit < 0) throw Object.assign(new Error('salePricePerUnit must be ≥ 0'), { status: 400 })
}

// ── POST /api/sales ────────────────────────────────────────────────────────────
router.post('/', async (req, res, next) => {
  try {
    validateSale(req.body)

    const {
      customerName,
      customerId,
      channel,
      sareeType,
      quantity,
      salePricePerUnit,
      costPricePerUnit,
      discount = 0,
      saleDate,
      notes = ''
    } = req.body

    const id              = uuidv4()
    const totalRevenue    = quantity * salePricePerUnit - discount
    const totalCost       = quantity * costPricePerUnit
    const grossProfit     = totalRevenue - totalCost
    const marginPercent   = totalRevenue > 0 ? ((grossProfit / totalRevenue) * 100).toFixed(2) : '0.00'

    const record = {
      id,
      type:             'sale',
      customerName,
      customerId:       customerId || null,
      channel,
      sareeType,
      quantity,
      salePricePerUnit,
      costPricePerUnit,
      discount,
      totalRevenue,
      totalCost,
      grossProfit,
      marginPercent:    parseFloat(marginPercent),
      saleDate:         saleDate || new Date().toISOString().split('T')[0],
      notes,
      createdAt:        new Date().toISOString()
    }

    const key = await putRecord('sales', id, record)
    await updateInventory(sareeType, -quantity)

    res.status(201).json({ success: true, id, key, data: record })
  } catch (err) {
    next(err)
  }
})

// ── GET /api/sales ─────────────────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const { year, month, channel, sareeType } = req.query
    let records = await listRecords('sales', {
      year:  year  ? parseInt(year)  : undefined,
      month: month ? parseInt(month) : undefined
    })

    // Optional client-side filters
    if (channel)   records = records.filter(r => r.channel === channel)
    if (sareeType) records = records.filter(r => r.sareeType === sareeType)

    // Sort newest first
    records.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

    res.json({ success: true, count: records.length, data: records })
  } catch (err) {
    next(err)
  }
})

// ── GET /api/sales/summary ─────────────────────────────────────────────────────
router.get('/summary', async (req, res, next) => {
  try {
    const now   = new Date()
    const year  = parseInt(req.query.year  || now.getFullYear())
    const month = parseInt(req.query.month || now.getMonth() + 1)

    const records = await listRecords('sales', { year, month })

    const totalRevenue  = records.reduce((s, r) => s + r.totalRevenue,  0)
    const totalCost     = records.reduce((s, r) => s + r.totalCost,     0)
    const grossProfit   = records.reduce((s, r) => s + r.grossProfit,   0)
    const totalUnits    = records.reduce((s, r) => s + r.quantity,      0)
    const marginPercent = totalRevenue > 0 ? ((grossProfit / totalRevenue) * 100).toFixed(2) : '0.00'

    // Revenue by channel
    const byChannel = records.reduce((acc, r) => {
      acc[r.channel] = (acc[r.channel] || 0) + r.totalRevenue
      return acc
    }, {})

    // Revenue by saree type
    const bySareeType = records.reduce((acc, r) => {
      acc[r.sareeType] = (acc[r.sareeType] || 0) + r.totalRevenue
      return acc
    }, {})

    res.json({
      success: true,
      period:  { year, month },
      summary: {
        totalRevenue,
        totalCost,
        grossProfit,
        marginPercent: parseFloat(marginPercent),
        totalSales:    records.length,
        totalUnits
      },
      byChannel,
      bySareeType
    })
  } catch (err) {
    next(err)
  }
})

export default router
