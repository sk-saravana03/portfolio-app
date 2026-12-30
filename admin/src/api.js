export const API = import.meta.env.VITE_API || 'http://localhost:4000'
export const fileUrl = (u) => (u?.startsWith('/files/') ? API + u : u)
export const token = {
  get: () => sessionStorage.getItem('token'),
  set: (t) => (t ? sessionStorage.setItem('token', t) : sessionStorage.removeItem('token')),
}
export async function api(path, { method = 'GET', body } = {}) {
  const form = body instanceof FormData
  const r = await fetch(API + path, {
    method,
    headers: { ...(body && !form && { 'Content-Type': 'application/json' }), ...(token.get() && { Authorization: `Bearer ${token.get()}` }) },
    body: form ? body : body && JSON.stringify(body),
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    if (r.status === 401 && path !== '/api/login') { token.set(null); window.dispatchEvent(new Event('logout')) }
    throw new Error(data.error || 'The server did not respond.')
  }
  return data
}
