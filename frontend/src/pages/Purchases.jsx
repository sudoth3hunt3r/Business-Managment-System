import { useState, useEffect } from 'react'
import { api } from '../lib/api.js'

const fmt = (n) => `LKR ${Number(n || 0).toLocaleString()}`
const SAREE_TYPES     = ['Kanjivaram silk', 'Banarasi', 'Cotton printed', 'Georgette', 'Chiffon', 'Linen', 'Tussar silk']
const PAYMENT_STATUSES = ['paid', 'partial', 'pending']

const EMPTY_FORM = {
  supplierName: '', sareeType: 'Kanjivaram silk', quantity: 1,
  costPerUnit: '', transportCost: 0, paymentStatus: 'paid',
  purchaseDate: new Date().toISOString().split('T')[0], notes: ''
}

export default function Purchases() {
  const [purchases, setPurchases] = useState([])
  const [form,      setForm]      = useState(EMPTY_FORM)
  const [loading,   setLoading]   = useState(true)
  const [saving,    setSaving]    = useState(false)
  const [error,     setError]     = useState(null)
  const [success,   setSuccess]   = useState(null)

  const loadPurchases = () => {
    api.getPurchases().then(r => setPurchases(r.data)).catch(e => setError(e.message)).finally(() => setLoading(false))
  }
  useEffect(() => { loadPurchases() }, [])

  const onChange = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }))

  const subtotal       = (form.quantity || 0) * (form.costPerUnit || 0)
  const totalCost      = subtotal + parseFloat(form.transportCost || 0)
  const perUnitWithTransport = form.quantity > 0 ? (totalCost / form.quantity).toFixed(2) : 0

  const onSubmit = async (e) => {
    e.preventDefault()
    setError(null); setSuccess(null); setSaving(true)
    try {
      await api.createPurchase({
        ...form,
        quantity:      parseInt(form.quantity),
        costPerUnit:   parseFloat(form.costPerUnit),
        transportCost: parseFloat(form.transportCost || 0)
      })
      setSuccess('Purchase recorded and stock updated!')
      setForm(EMPTY_FORM)
      loadPurchases()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className='page-header'>
        <h1 className='page-title'>Purchases</h1>
      </div>

      <div className='card' style={{ marginBottom: 20 }}>
        <div className='card-title'>🛒 Record a purchase</div>
        <form onSubmit={onSubmit}>
          <div className='form-row'>
            <div className='field'>
              <label>Supplier name *</label>
              <input name='supplierName' value={form.supplierName} onChange={onChange} placeholder='e.g. Kanchipuram Silks Co.' required />
            </div>
            <div className='field'>
              <label>Purchase date</label>
              <input name='purchaseDate' type='date' value={form.purchaseDate} onChange={onChange} />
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
              <label>Cost per unit (LKR) *</label>
              <input name='costPerUnit' type='number' min='0' step='0.01' value={form.costPerUnit} onChange={onChange} placeholder='3100' required />
            </div>
          </div>
          <div className='form-row'>
            <div className='field'>
              <label>Transport cost (LKR)</label>
              <input name='transportCost' type='number' min='0' value={form.transportCost} onChange={onChange} placeholder='0' />
            </div>
            <div className='field'>
              <label>Payment status</label>
              <select name='paymentStatus' value={form.paymentStatus} onChange={onChange}>
                {PAYMENT_STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
              </select>
            </div>
          </div>
          <div className='field' style={{ marginBottom: 12 }}>
            <label>Notes</label>
            <input name='notes' value={form.notes} onChange={onChange} placeholder='e.g. seasonal stock, urgent reorder' />
          </div>

          {form.costPerUnit && (
            <div className='info-box'>
              Subtotal: <strong>{fmt(subtotal)}</strong> &nbsp;·&nbsp;
              Total (incl. transport): <strong>{fmt(totalCost)}</strong> &nbsp;·&nbsp;
              Per unit (all-in): <strong>LKR {perUnitWithTransport}</strong>
            </div>
          )}

          {error   && <p style={{ color: '#C0392B', fontSize: 13, marginTop: 8 }}>❌ {error}</p>}
          {success && <p style={{ color: '#1D9E75', fontSize: 13, marginTop: 8 }}>✅ {success}</p>}

          <div className='form-actions'>
            <button type='button' className='btn-secondary' onClick={() => setForm(EMPTY_FORM)}>Clear</button>
            <button type='submit' className='btn-primary' disabled={saving}>{saving ? 'Saving…' : 'Save purchase'}</button>
          </div>
        </form>
      </div>

      <div className='card'>
        <div className='card-title'>📋 Purchase history</div>
        {loading ? <p className='text-muted'>Loading…</p> : purchases.length === 0 ? <p className='text-muted'>No purchases yet.</p> : (
          <table>
            <thead>
              <tr><th>Date</th><th>Supplier</th><th>Type</th><th>Qty</th><th>Unit cost</th><th>Total</th><th>Status</th></tr>
            </thead>
            <tbody>
              {purchases.map(p => (
                <tr key={p.id}>
                  <td>{p.purchaseDate}</td>
                  <td>{p.supplierName}</td>
                  <td>{p.sareeType}</td>
                  <td>{p.quantity}</td>
                  <td>{fmt(p.costPerUnit)}</td>
                  <td>{fmt(p.totalCost)}</td>
                  <td><span className={`badge badge-${p.paymentStatus}`}>{p.paymentStatus}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
