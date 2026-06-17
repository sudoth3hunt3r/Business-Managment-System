import { useState, useEffect } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { api } from '../lib/api.js'

const fmt = (n) => `LKR ${Number(n || 0).toLocaleString()}`

export default function Dashboard() {
  const [sales,    setSales]    = useState(null)
  const [purchase, setPurchase] = useState(null)
  const [inv,      setInv]      = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState(null)

  useEffect(() => {
    Promise.all([
      api.getSalesSummary(),
      api.getPurchasesSummary(),
      api.getInventory()
    ]).then(([s, p, i]) => {
      setSales(s)
      setPurchase(p)
      setInv(i)
    }).catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <p className='text-muted'>Loading dashboard…</p>
  if (error)   return <p className='text-danger'>Error: {error}</p>

  const sm = sales?.summary    || {}
  const pm = purchase?.summary || {}
  const im = inv?.summary      || {}

  const channelData = Object.entries(sales?.byChannel || {}).map(([name, value]) => ({ name, value }))

  return (
    <div>
      <div className='page-header'>
        <h1 className='page-title'>Dashboard</h1>
        <span className='text-muted' style={{ fontSize: 13 }}>
          {new Date().toLocaleDateString('en-LK', { month: 'long', year: 'numeric' })}
        </span>
      </div>

      {/* Metrics */}
      <div className='metric-grid'>
        <div className='metric'>
          <div className='metric-label'>Revenue this month</div>
          <div className='metric-value'>{fmt(sm.totalRevenue)}</div>
          <div className='metric-sub'>{sm.totalSales || 0} sales · {sm.totalUnits || 0} units</div>
        </div>
        <div className='metric'>
          <div className='metric-label'>Total purchase cost</div>
          <div className='metric-value'>{fmt(pm.totalSpend)}</div>
          <div className='metric-sub'>{pm.totalPurchases || 0} purchases</div>
        </div>
        <div className='metric'>
          <div className='metric-label'>Gross profit</div>
          <div className='metric-value text-success'>{fmt(sm.grossProfit)}</div>
          <div className='metric-sub'>{sm.marginPercent || 0}% margin</div>
        </div>
        <div className='metric'>
          <div className='metric-label'>Stock value</div>
          <div className='metric-value'>{fmt(im.totalStockValue)}</div>
          <div className='metric-sub'>
            {im.totalUnits || 0} units · 
            {im.lowStockCount > 0
              ? <span className='text-danger'> {im.lowStockCount} low stock</span>
              : ' all OK'}
          </div>
        </div>
      </div>

      <div className='two-col'>
        {/* Channel revenue chart */}
        <div className='card'>
          <div className='card-title'>Revenue by channel</div>
          {channelData.length === 0
            ? <p className='text-muted' style={{ fontSize: 13 }}>No sales recorded yet.</p>
            : <>
              {channelData.map(({ name, value }) => {
                const max   = Math.max(...channelData.map(d => d.value))
                const width = max > 0 ? (value / max) * 100 : 0
                return (
                  <div key={name} style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}>
                      <span style={{ textTransform: 'capitalize' }}>{name}</span>
                      <span style={{ fontWeight: 500 }}>{fmt(value)}</span>
                    </div>
                    <div className='progress-bar-wrap'>
                      <div className={`progress-bar bar-${name}`} style={{ width: `${width}%` }} />
                    </div>
                  </div>
                )
              })}
              <ResponsiveContainer width='100%' height={140} style={{ marginTop: 16 }}>
                <BarChart data={channelData} barSize={32}>
                  <XAxis dataKey='name' tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={v => fmt(v)} />
                  <Bar dataKey='value' fill='#1D9E75' radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </>
          }
        </div>

        {/* Stock alert + inventory snapshot */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {im.lowStockCount > 0 && (
            <div className='card'>
              <div className='card-title'>⚠️ Low stock alerts</div>
              <LowStockAlerts />
            </div>
          )}
          <div className='card'>
            <div className='card-title'>Inventory snapshot</div>
            <InventorySnapshot items={inv?.data || []} />
          </div>
        </div>
      </div>
    </div>
  )
}

function LowStockAlerts() {
  const [alerts, setAlerts] = useState([])
  useEffect(() => { api.getAlerts().then(r => setAlerts(r.data)) }, [])
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {alerts.map(a => (
        <div key={a.sareeType} className='alert-bar'>
          {a.sareeType} — {a.quantity === 0 ? 'OUT OF STOCK' : `${a.quantity} remaining`}
        </div>
      ))}
    </div>
  )
}

function InventorySnapshot({ items }) {
  if (!items.length) return <p className='text-muted' style={{ fontSize: 13 }}>No inventory data yet.</p>
  return (
    <table>
      <thead>
        <tr><th>Type</th><th>Qty</th><th>Status</th></tr>
      </thead>
      <tbody>
        {items.slice(0, 5).map(item => (
          <tr key={item.sareeType}>
            <td>{item.sareeType}</td>
            <td>{item.quantity}</td>
            <td>
              <span className={`badge badge-${item.isLowStock ? 'low' : 'ok'}`}>
                {item.isLowStock ? 'Low' : 'OK'}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
