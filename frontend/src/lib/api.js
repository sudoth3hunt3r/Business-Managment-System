/**
 * lib/api.js
 * Central API client. All components import from here.
 * BASE_URL is empty in production (same origin). In dev, Vite proxies /api → :8080.
 */

const BASE = ''

async function request(method, path, body) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' }
  }
  if (body) opts.body = JSON.stringify(body)

  const res  = await fetch(`${BASE}${path}`, opts)
  const data = await res.json()

  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
  return data
}

export const api = {
  // Sales
  getSales:        (params = {}) => request('GET', `/api/sales?${new URLSearchParams(params)}`),
  getSalesSummary: (params = {}) => request('GET', `/api/sales/summary?${new URLSearchParams(params)}`),
  createSale:      (body)        => request('POST', '/api/sales', body),

  // Purchases
  getPurchases:        (params = {}) => request('GET', `/api/purchases?${new URLSearchParams(params)}`),
  getPurchasesSummary: (params = {}) => request('GET', `/api/purchases/summary?${new URLSearchParams(params)}`),
  createPurchase:      (body)        => request('POST', '/api/purchases', body),

  // Customers
  getCustomers:   (params = {}) => request('GET', `/api/customers?${new URLSearchParams(params)}`),
  getCustomer:    (id)          => request('GET', `/api/customers/${id}`),
  createCustomer: (body)        => request('POST', '/api/customers', body),
  updateCustomer: (id, body)    => request('PUT',  `/api/customers/${id}`, body),

  // Inventory
  getInventory:     ()     => request('GET',  '/api/inventory'),
  getAlerts:        ()     => request('GET',  '/api/inventory/alerts'),
  adjustInventory:  (body) => request('POST', '/api/inventory/adjust', body)
}
