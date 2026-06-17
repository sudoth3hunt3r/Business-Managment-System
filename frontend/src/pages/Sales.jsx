import { useState, useEffect } from 'react'
import { api } from '../lib/api.js'

const fmt       = (n) => `LKR ${Number(n || 0).toLocaleString()}`
const CHANNELS  = ['peer', 'school', 'facebook', 'website']
const SAREE_TYPES = ['Kanjivaram silk', 'Banarasi', 'Cotton printed', 'Georgette', 'Chiffon', 'Linen', 'Tussar silk']

const EMPTY_FORM = {
  customerName: '', customerId: '', channel: 'peer',
  sareeType: 'Kanjivaram silk', quantity: 1,
  salePricePerUnit: '', costPricePerUnit: '', discount: 0,
  saleDate: new Date().toISOString().split('T')[0], notes: ''
}

export default function Sales() {
  const [sales,   setSales]   = useState([])
  const [form,    setForm]    = useState(EMPTY_FORM)
  const [loading, setLoading] = useState(true)
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState(null)
  const [success, setSuccess] = useState(null)

  const loadSales = () => {
    api.getSales().then(r => setSales(r.data)).catch(e => setError(e.message)).finally(() => setLoading(false))
  }

  useEffect(() => { loadSales() }, [])

  const onChange = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }))

  const totalRevenue  = (form.quantity * (form.salePricePerUnit || 0)) - (form.discount || 0)
  const totalCost     = form.quantity * (form.costPricePerUnit || 0)
  const margin        = totalRevenue > 0 ? (((totalRevenue - totalCost) / totalRevenue) * 100).toFixed(1) : 0

  const onSubmit = async (e) => {
    e.preventDefault()
    setError(null); setSuccess(null); setSaving(true)
    try {
      await api.createSale({
        ...form,
        quantity:         parseInt(form.quantity),
        salePricePerUnit: parseFloat(form.salePricePerUnit),
        costPricePerUnit: parseFloat(form.costPricePerUnit),
        discount:         parseFloat(form.discount || 0)
      })
      setSuccess('Sale recorded successfully!')
      setForm(EMPTY_FORM)
      loadSales()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className='page-header'>
        <h1 className='page-title'>Sales</h1>
      </div>

      {/* Form */}
      <div className='card' style={{ marginBottom: 20 }}>
        <div className='card-title'>🧾 Record a sale</div>
        <form onSubmit={onSubmit}>
          <div className='form-row'>
            <div className='field'>
              <label>Customer name *</label>
              <input name='customerName' value={form.customerName} onChange={onChange} placeholder='e.g. Kamala Sirisena' required />
            </div>
            <div className='field'>
              <label>Channel *</label>
              <select name='channel' value={form.channel} onChange={onChange}>
                {CHANNELS.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
              </select>
            </div>
          </div>
          <div className='form-row-3'>
            <div className='field'>
              <label>Saree type *</label>
              <select name='sareeType' value={form.sareeType} onChange={onChange}>
                {SAREE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className='field'>
              <label>Quantity *</label>
              <input name='quantity' type='number' min='1' value={form.quantity} onChange={onChange} required />
            </div>
            <div className='field'>
              <label>Sale price / unit (LKR) *</label>
              <input name='salePricePerUnit' type='number' min='0' step='0.01' value={form.salePricePerUnit} onChange={onChange} placeholder='4500' required />
            </div>
          </div>
          <div className='form-row-3'>
            <div className='field'>
              <label>Cost price / unit (LKR) *</label>
              <input name='costPricePerUnit' type='number' min='0' step='0.01' value={form.costPricePerUnit} onChange={onChange} placeholder='3100' required />
            </div>
            <div className='field'>
              <label>Discount (LKR)</label>
              <input name='discount' type='number' min='0' value={form.discount} onChange={onChange} />
            </div>
            <div className='field'>
              <label>Sale date</label>
              <input name='saleDate' type='date' value={form.saleDate} onChange={onChange} />
            </div>
          </div>
          <div className='field' style={{ marginBottom: 12 }}>
            <label>Notes</label>
            <input name='notes' value={form.notes} onChange={onChange} placeholder='e.g. bulk order, gifting season' />
          </div>

          {/* Live margin preview */}
          {form.salePricePerUnit && form.costPricePerUnit && (
            <div className='info-box'>
              Total revenue: <strong>{fmt(totalRevenue)}</strong> &nbsp;·&nbsp;
              Cost: <strong>{fmt(totalCost)}</strong> &nbsp;·&nbsp;
              Margin: <strong style={{ color: margin > 0 ? '#1D9E75' : '#C0392B' }}>{margin}%</strong>
            </div>
          )}

          {error   && <p style={{ color: '#C0392B', fontSize: 13, marginTop: 8 }}>❌ {error}</p>}
          {success && <p style={{ color: '#1D9E75', fontSize: 13, marginTop: 8 }}>✅ {success}</p>}

          <div className='form-actions'>
            <button type='button' className='btn-secondary' onClick={() => setForm(EMPTY_FORM)}>Clear</button>
            <button type='submit' className='btn-primary' disabled={saving}>{saving ? 'Saving…' : 'Save sale'}</button>
          </div>
        </form>
      </div>

      {/* Sales list */}
      <div className='card'>
        <div className='card-title'>📋 Sales history</div>
        {loading ? <p className='text-muted'>Loading…</p> : sales.length === 0 ? <p className='text-muted'>No sales yet. Record your first sale above.</p> : (
          <table>
            <thead>
              <tr><th>Date</th><th>Customer</th><th>Type</th><th>Qty</th><th>Revenue</th><th>Margin</th><th>Channel</th></tr>
            </thead>
            <tbody>
              {sales.map(s => (
                <tr key={s.id}>
                  <td>{s.saleDate}</td>
                  <td>{s.customerName}</td>
                  <td>{s.sareeType}</td>
                  <td>{s.quantity}</td>
                  <td>{fmt(s.totalRevenue)}</td>
                  <td style={{ color: s.marginPercent > 0 ? '#1D9E75' : '#C0392B' }}>{s.marginPercent}%</td>
                  <td><span className={`badge badge-${s.channel}`}>{s.channel}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
