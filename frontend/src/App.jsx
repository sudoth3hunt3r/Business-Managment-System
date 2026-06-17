import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import Dashboard  from './pages/Dashboard.jsx'
import Sales      from './pages/Sales.jsx'
import Purchases  from './pages/Purchases.jsx'
import Customers  from './pages/Customers.jsx'
import Inventory  from './pages/Inventory.jsx'

const NAV = [
  { to: '/',           label: 'Dashboard',  icon: '⊞' },
  { to: '/sales',      label: 'Sales',      icon: '🧾' },
  { to: '/purchases',  label: 'Purchases',  icon: '🛒' },
  { to: '/customers',  label: 'Customers',  icon: '👥' },
  { to: '/inventory',  label: 'Inventory',  icon: '📦' }
]

export default function App() {
  return (
    <BrowserRouter>
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
        {/* ── Top nav ── */}
        <nav style={{
          background: '#fff', borderBottom: '1px solid #E5E5E3',
          display: 'flex', alignItems: 'center', padding: '0 24px',
          height: 52, position: 'sticky', top: 0, zIndex: 100
        }}>
          <span style={{ fontWeight: 700, fontSize: 15, marginRight: 24, color: '#1D9E75' }}>
            🧣 Saree Manager
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            {NAV.map(({ to, label, icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                style={({ isActive }) => ({
                  display: 'flex', alignItems: 'center', gap: 5,
                  padding: '6px 12px', borderRadius: 6, textDecoration: 'none',
                  fontSize: 13, fontWeight: isActive ? 600 : 400,
                  color: isActive ? '#1A1A18' : '#6B6B68',
                  background: isActive ? '#F7F7F6' : 'transparent'
                })}
              >
                <span>{icon}</span>{label}
              </NavLink>
            ))}
          </div>
          <div style={{ marginLeft: 'auto', fontSize: 12, color: '#6B6B68', display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 28, height: 28, borderRadius: '50%', background: '#D1FAE5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: 11, color: '#065F46' }}>NK</div>
            Nisha
          </div>
        </nav>

        {/* ── Page content ── */}
        <main style={{ flex: 1, padding: '24px', maxWidth: 1100, margin: '0 auto', width: '100%' }}>
          <Routes>
            <Route path='/'           element={<Dashboard />}  />
            <Route path='/sales'      element={<Sales />}      />
            <Route path='/purchases'  element={<Purchases />}  />
            <Route path='/customers'  element={<Customers />}  />
            <Route path='/inventory'  element={<Inventory />}  />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
