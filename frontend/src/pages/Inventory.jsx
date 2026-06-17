import { useState, useEffect } from 'react'
import { api } from '../lib/api.js'

const fmt = (n) => `LKR ${Number(n || 0).toLocaleString()}`

export default function Inventory() {
  const [inv,     setInv]     = useState(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  // Manual adjust form
  const [adjForm,   setAdjForm]   = useState({ sareeType: '', quantity: 0, reason: 'manual adjustment' })
  const [adjSaving, setAdjSaving] = useState(false)
  const [adjMsg,    setAdjMsg]    = useState(null)

  const loadInventory = () => {
    api.getInventory().then(r => setInv(r)).catch(e => setError(e.message)).finally(() => setLoading(false))
  }
  useEffect(() => { loadInventory() }, [])

  const onAdjust = async (e) => {
    e.preventDefault()
    setAdjMsg(null); setAdjSaving(true)
    try {
      await api.adjustInventory({
        sareeType: adjForm.sareeType,
        quantity:  parseInt(adjForm.quantity),
        reason:    adjForm.reason
      })
      setAdjMsg({ type: 'success', text: 'Stock adjusted successfully.' })
      setAdjForm({ sareeType: '', quantity: 0, reason: 'manual adjustment' })
      loadInventory()
    } catch (err) {
      setAdjMsg({ type: 'error', text: err.message })
    } finally {
      setAdjSaving(false)
    }
  }

  if (loading) return <p className='text-muted'>Loading inventory…</p>
  if (error)   return <p className='text-danger'>Error: {error}</p>

  const sm    = inv?.summary || {}
  const items = inv?.data    || []

  return (
    <div>
      <div className='page-header'>
        <h1 className='page-title'>Inventory</h1>
        <span className='text-muted' style={{ fontSize: 12 }}>
          Last updated: {inv?.updatedAt ? new Date(inv.updatedAt).toLocaleString() : 'never'}
        </span>
      </div>

      {/* Summary metrics */}
      <div className='metric-grid' style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
        <div className='metric'>
          <div className='metric-label'>Total SKUs</div>
          <div className='metric-value'>{sm.totalSKUs || 0}</div>
        </div>
        <div className='metric'>
          <div className='metric-label'>Total units</div>
          <div className='metric-value'>{sm.totalUnits || 0}</div>
        </div>
        <div className='metric'>
          <div className='metric-label'>Stock value (cost)</div>
          <div className='metric-value'>{fmt(sm.totalStockValue)}</div>
        </div>
        <div className='metric'>
          <div className='metric-label'>Low stock alerts</div>
          <div className='metric-value' style={{ color: sm.lowStockCount > 0 ? '#C0392B' : '#1D9E75' }}>
            {sm.lowStockCount || 0}
          </div>
        </div>
      </div>

      <div className='two-col' style={{ alignItems: 'start' }}>
        {/* Stock table */}
        <div className='card'>
          <div className='card-title'>📦 Current stock levels</div>
          {items.length === 0
            ? <p className='text-muted'>No inventory data yet. Record a purchase to start tracking stock.</p>
            : (
              <table>
                <thead>
                  <tr><th>Saree type</th><th>In stock</th><th>Avg cost</th><th>Value</th><th>Status</th><th>Level</th></tr>
                </thead>
                <tbody>
                  {items.map(item => {
                    const maxQty = Math.max(...items.map(i => i.quantity), 1)
                    const pct    = Math.round((item.quantity / maxQty) * 100)
                    const barClass = item.isLowStock ? 'bar-peer' : 'bar-school'
                    return (
                      <tr key={item.sareeType}>
                        <td>{item.sareeType}</td>
                        <td><strong>{item.quantity}</strong></td>
                        <td>{fmt(item.avgCostPerUnit?.toFixed(0))}</td>
                        <td>{fmt(item.stockValue)}</td>
                        <td>
                          <span className={`badge badge-${item.isLowStock ? 'low' : 'ok'}`}>
                            {item.quantity === 0 ? 'Out of stock' : item.isLowStock ? 'Low' : 'OK'}
                          </span>
                        </td>
                        <td style={{ minWidth: 80 }}>
                          <div className='progress-bar-wrap'>
                            <div className={`progress-bar ${barClass}`} style={{ width: `${pct}%` }} />
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )
          }
        </div>

        {/* Manual adjustment */}
        <div className='card'>
          <div className='card-title'>⚙️ Manual stock adjustment</div>
          <p className='text-muted' style={{ fontSize: 12, marginBottom: 14 }}>
            Use for damaged goods, miscounts, or corrections. Purchases and sales update stock automatically.
          </p>
          <form onSubmit={onAdjust}>
            <div className='field' style={{ marginBottom: 10 }}>
              <label>Saree type *</label>
              <input
                value={adjForm.sareeType}
                onChange={e => setAdjForm(f => ({ ...f, sareeType: e.target.value }))}
                placeholder='e.g. Kanjivaram silk'
                required
              />
            </div>
            <div className='field' style={{ marginBottom: 10 }}>
              <label>Quantity adjustment (negative to remove) *</label>
              <input
                type='number'
                value={adjForm.quantity}
                onChange={e => setAdjForm(f => ({ ...f, quantity: e.target.value }))}
                placeholder='-2 to remove, +5 to add'
                required
              />
            </div>
            <div className='field' style={{ marginBottom: 14 }}>
              <label>Reason</label>
              <input
                value={adjForm.reason}
                onChange={e => setAdjForm(f => ({ ...f, reason: e.target.value }))}
                placeholder='e.g. damaged in transit'
              />
            </div>
            {adjMsg && (
              <p style={{ color: adjMsg.type === 'success' ? '#1D9E75' : '#C0392B', fontSize: 13, marginBottom: 8 }}>
                {adjMsg.type === 'success' ? '✅' : '❌'} {adjMsg.text}
              </p>
            )}
            <button type='submit' className='btn-primary' disabled={adjSaving} style={{ width: '100%' }}>
              {adjSaving ? 'Adjusting…' : 'Apply adjustment'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
