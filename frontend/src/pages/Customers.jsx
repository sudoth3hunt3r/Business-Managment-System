import { useState, useEffect } from 'react'
import { api } from '../lib/api.js'

const fmt     = (n) => `LKR ${Number(n || 0).toLocaleString()}`
const CHANNELS = ['peer', 'school', 'facebook', 'website']

const EMPTY_FORM = {
  name: '', phone: '', channel: 'peer',
  schoolName: '', contactPerson: '', notes: ''
}

export default function Customers() {
  const [customers, setCustomers] = useState([])
  const [form,      setForm]      = useState(EMPTY_FORM)
  const [loading,   setLoading]   = useState(true)
  const [saving,    setSaving]    = useState(false)
  const [error,     setError]     = useState(null)
  const [success,   setSuccess]   = useState(null)
  const [filter,    setFilter]    = useState('')

  const loadCustomers = () => {
    api.getCustomers().then(r => setCustomers(r.data)).catch(e => setError(e.message)).finally(() => setLoading(false))
  }
  useEffect(() => { loadCustomers() }, [])

  const onChange = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }))

  const onSubmit = async (e) => {
    e.preventDefault()
    setError(null); setSuccess(null); setSaving(true)
    try {
      await api.createCustomer(form)
      setSuccess('Customer added!')
      setForm(EMPTY_FORM)
      loadCustomers()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const filtered = customers.filter(c =>
    !filter || c.name.toLowerCase().includes(filter.toLowerCase()) || c.phone.includes(filter)
  )

  const initials = (name) => name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const avatarBg = { peer: '#D1FAE5', school: '#DBEAFE', facebook: '#EDE9FE', website: '#FEF3C7' }
  const avatarTx = { peer: '#065F46', school: '#1E40AF', facebook: '#4C1D95', website: '#92400E' }

  return (
    <div>
      <div className='page-header'>
        <h1 className='page-title'>Customers</h1>
      </div>

      <div className='two-col' style={{ alignItems: 'start' }}>
        {/* Add customer form */}
        <div className='card'>
          <div className='card-title'>👤 Add customer</div>
          <form onSubmit={onSubmit}>
            <div className='field' style={{ marginBottom: 10 }}>
              <label>Full name *</label>
              <input name='name' value={form.name} onChange={onChange} placeholder='e.g. Seetha Perera' required />
            </div>
            <div className='field' style={{ marginBottom: 10 }}>
              <label>Phone / WhatsApp</label>
              <input name='phone' value={form.phone} onChange={onChange} placeholder='+94 77 xxx xxxx' />
            </div>
            <div className='field' style={{ marginBottom: 10 }}>
              <label>Channel *</label>
              <select name='channel' value={form.channel} onChange={onChange}>
                {CHANNELS.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
              </select>
            </div>
            {form.channel === 'school' && (
              <>
                <div className='field' style={{ marginBottom: 10 }}>
                  <label>School name</label>
                  <input name='schoolName' value={form.schoolName} onChange={onChange} placeholder='e.g. Musaeus College' />
                </div>
                <div className='field' style={{ marginBottom: 10 }}>
                  <label>Contact person</label>
                  <input name='contactPerson' value={form.contactPerson} onChange={onChange} placeholder='e.g. Mrs. Perera (bursar)' />
                </div>
              </>
            )}
            <div className='field' style={{ marginBottom: 10 }}>
              <label>Notes</label>
              <input name='notes' value={form.notes} onChange={onChange} placeholder='e.g. prefers silk, festive season buyer' />
            </div>
            {error   && <p style={{ color: '#C0392B', fontSize: 13, marginTop: 8 }}>❌ {error}</p>}
            {success && <p style={{ color: '#1D9E75', fontSize: 13, marginTop: 8 }}>✅ {success}</p>}
            <div className='form-actions'>
              <button type='button' className='btn-secondary' onClick={() => setForm(EMPTY_FORM)}>Clear</button>
              <button type='submit' className='btn-primary' disabled={saving}>{saving ? 'Saving…' : 'Add customer'}</button>
            </div>
          </form>
        </div>

        {/* Customer list */}
        <div className='card'>
          <div className='card-title'>👥 Customer directory</div>
          <input
            style={{ marginBottom: 14 }}
            placeholder='Search by name or phone…'
            value={filter}
            onChange={e => setFilter(e.target.value)}
          />
          {loading ? <p className='text-muted'>Loading…</p> : filtered.length === 0 ? <p className='text-muted'>No customers found.</p> : (
            <table>
              <thead>
                <tr><th>Name</th><th>Channel</th><th>Orders</th><th>Spend</th></tr>
              </thead>
              <tbody>
                {filtered.map(c => (
                  <tr key={c.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 28, height: 28, borderRadius: '50%', background: avatarBg[c.channel], color: avatarTx[c.channel], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 600 }}>
                          {initials(c.name)}
                        </div>
                        <div>
                          <div style={{ fontSize: 13 }}>{c.name}</div>
                          {c.phone && <div style={{ fontSize: 11, color: '#6B6B68' }}>{c.phone}</div>}
                        </div>
                      </div>
                    </td>
                    <td><span className={`badge badge-${c.channel}`}>{c.channel}</span></td>
                    <td>{c.totalOrders}</td>
                    <td>{fmt(c.totalSpend)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
