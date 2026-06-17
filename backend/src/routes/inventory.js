/**
 * routes/inventory.js
 *
 * GET  /api/inventory           — current stock levels
 * POST /api/inventory/adjust    — manually adjust stock (restock or correction)
 * GET  /api/inventory/alerts    — items below low-stock threshold
 *
 * Inventory state is a single JSON file (inventory_state.json) in S3.
 * It is updated on every purchase (stock in) and sale (stock out) via
 * the updateInventory() helper called from sales/purchases routes.
 */

import { Router } from 'express'
import { getRecord, putRecord } from '../lib/s3.js'

const router = Router()

const INVENTORY_KEY  = 'inventory/inventory_state.json'
const LOW_STOCK_THRESHOLD = 3   // alert when units remaining ≤ this

// ── Internal helper — read current inventory state ─────────────────────────────
async function readInventory() {
  const state = await getRecord(INVENTORY_KEY)
  return state || { items: {}, updatedAt: null }
}

// ── Internal helper — write inventory state ────────────────────────────────────
async function writeInventory(state) {
  state.updatedAt = new Date().toISOString()
  await putRecord('inventory', 'state', state)
  return state
}

/**
 * updateInventory — called by sales and purchase routes to keep stock in sync.
 *
 * @param {string} sareeType  - The saree variety
 * @param {number} delta      - Positive = stock in (purchase), Negative = stock out (sale)
 * @param {number} costPerUnit - Used to update average cost price
 */
export async function updateInventory(sareeType, delta, costPerUnit = null) {
  const state = await readInventory()

  if (!state.items[sareeType]) {
    state.items[sareeType] = { quantity: 0, avgCostPerUnit: 0, lastUpdated: null }
  }

  const item = state.items[sareeType]

  if (delta > 0 && costPerUnit !== null) {
    // Weighted average cost when restocking
    const existingValue = item.quantity * item.avgCostPerUnit
    const newValue      = delta * costPerUnit
    const newQty        = item.quantity + delta
    item.avgCostPerUnit = newQty > 0 ? (existingValue + newValue) / newQty : costPerUnit
  }

  item.quantity    = Math.max(0, item.quantity + delta)
  item.lastUpdated = new Date().toISOString()

  await writeInventory(state)
  return item
}

// ── GET /api/inventory ─────────────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const state = await readInventory()

    const items = Object.entries(state.items).map(([sareeType, data]) => ({
      sareeType,
      ...data,
      stockValue:    parseFloat((data.quantity * data.avgCostPerUnit).toFixed(2)),
      isLowStock:    data.quantity <= LOW_STOCK_THRESHOLD
    }))

    const totalStockValue = items.reduce((s, i) => s + i.stockValue, 0)
    const lowStockItems   = items.filter(i => i.isLowStock)

    res.json({
      success: true,
      updatedAt: state.updatedAt,
      summary: {
        totalSKUs:      items.length,
        totalUnits:     items.reduce((s, i) => s + i.quantity, 0),
        totalStockValue: parseFloat(totalStockValue.toFixed(2)),
        lowStockCount:  lowStockItems.length
      },
      data: items.sort((a, b) => a.sareeType.localeCompare(b.sareeType))
    })
  } catch (err) {
    next(err)
  }
})

// ── GET /api/inventory/alerts ──────────────────────────────────────────────────
router.get('/alerts', async (req, res, next) => {
  try {
    const state = await readInventory()

    const alerts = Object.entries(state.items)
      .filter(([, data]) => data.quantity <= LOW_STOCK_THRESHOLD)
      .map(([sareeType, data]) => ({
        sareeType,
        quantity:   data.quantity,
        threshold:  LOW_STOCK_THRESHOLD,
        severity:   data.quantity === 0 ? 'out-of-stock' : 'low'
      }))

    res.json({ success: true, count: alerts.length, data: alerts })
  } catch (err) {
    next(err)
  }
})

// ── POST /api/inventory/adjust ─────────────────────────────────────────────────
// Use for manual corrections (damaged goods, miscounts, etc.)
router.post('/adjust', async (req, res, next) => {
  try {
    const { sareeType, quantity, reason = 'manual adjustment' } = req.body

    if (!sareeType) throw Object.assign(new Error('sareeType is required'), { status: 400 })
    if (typeof quantity !== 'number') throw Object.assign(new Error('quantity must be a number (positive or negative)'), { status: 400 })

    const item = await updateInventory(sareeType, quantity)

    res.json({
      success: true,
      message: `Stock adjusted by ${quantity > 0 ? '+' : ''}${quantity}`,
      reason,
      data: { sareeType, ...item }
    })
  } catch (err) {
    next(err)
  }
})

export default router
