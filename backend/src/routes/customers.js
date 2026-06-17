/**
 * routes/customers.js
 *
 * POST /api/customers        — add a new customer
 * GET  /api/customers        — list all customers
 * GET  /api/customers/:id    — get single customer
 * PUT  /api/customers/:id    — update customer details
 */

import { Router } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { putRecord, getRecord, listRecords } from '../lib/s3.js'

const router = Router()

const CHANNELS = ['peer', 'school', 'facebook', 'website']

function validateCustomer(body) {
  if (!body.name || body.name.trim() === '') {
    throw Object.assign(new Error('name is required'), { status: 400 })
  }
  if (!body.channel || !CHANNELS.includes(body.channel)) {
    throw Object.assign(new Error(`channel must be one of: ${CHANNELS.join(', ')}`), { status: 400 })
  }
}

// ── POST /api/customers ────────────────────────────────────────────────────────
router.post('/', async (req, res, next) => {
  try {
    validateCustomer(req.body)

    const {
      name,
      phone = '',
      channel,
      schoolName = '',
      contactPerson = '',
      notes = ''
    } = req.body

    const id = uuidv4()

    const record = {
      id,
      type:          'customer',
      name:          name.trim(),
      phone,
      channel,
      schoolName:    channel === 'school' ? schoolName : '',
      contactPerson: channel === 'school' ? contactPerson : '',
      notes,
      totalOrders:   0,
      totalSpend:    0,
      createdAt:     new Date().toISOString(),
      updatedAt:     new Date().toISOString()
    }

    const key = await putRecord('customers', id, record)

    res.status(201).json({ success: true, id, key, data: record })
  } catch (err) {
    next(err)
  }
})

// ── GET /api/customers ─────────────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const { channel, search } = req.query
    let records = await listRecords('customers')

    if (channel) records = records.filter(r => r.channel === channel)
    if (search)  records = records.filter(r =>
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.phone.includes(search)
    )

    // Sort by total spend descending (best customers first)
    records.sort((a, b) => b.totalSpend - a.totalSpend)

    res.json({ success: true, count: records.length, data: records })
  } catch (err) {
    next(err)
  }
})

// ── GET /api/customers/:id ─────────────────────────────────────────────────────
router.get('/:id', async (req, res, next) => {
  try {
    const key    = `customers/customer_${req.params.id}.json`
    const record = await getRecord(key)

    if (!record) {
      return res.status(404).json({ success: false, error: 'Customer not found' })
    }
    res.json({ success: true, data: record })
  } catch (err) {
    next(err)
  }
})

// ── PUT /api/customers/:id ─────────────────────────────────────────────────────
router.put('/:id', async (req, res, next) => {
  try {
    const key      = `customers/customer_${req.params.id}.json`
    const existing = await getRecord(key)

    if (!existing) {
      return res.status(404).json({ success: false, error: 'Customer not found' })
    }

    // Merge — only allow specific fields to be updated
    const allowedUpdates = ['name', 'phone', 'channel', 'schoolName', 'contactPerson', 'notes']
    const updates = {}
    for (const field of allowedUpdates) {
      if (req.body[field] !== undefined) updates[field] = req.body[field]
    }

    const updated = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString()
    }

    await putRecord('customers', req.params.id, updated)

    res.json({ success: true, data: updated })
  } catch (err) {
    next(err)
  }
})

export default router
