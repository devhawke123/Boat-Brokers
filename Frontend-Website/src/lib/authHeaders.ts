import { clearStoredAdmin, getAdminToken } from '../admin-portal/lib/session'
import { clearStoredSeller, getSellerToken } from '../seller-portal/lib/session'

// Admin pages also call seller-portal API helpers, so the token is picked by
// which portal we're in, not by which api.ts module makes the request.
function currentPortal() {
  const path = window.location.pathname
  if (path.startsWith('/admin-portal')) return { token: getAdminToken(), clear: clearStoredAdmin, login: '/admin-portal/login' }
  if (path.startsWith('/seller-portal')) return { token: getSellerToken(), clear: clearStoredSeller, login: '/seller-portal/login' }
  return null
}

export function authHeaders(): Record<string, string> {
  const token = currentPortal()?.token
  return token ? { Authorization: `Bearer ${token}` } : {}
}

// The server rejected our token (expired or tampered): sign out and go to login.
export function handleUnauthorized(res: Response) {
  const portal = currentPortal()
  if (res.status === 401 && portal?.token) {
    portal.clear()
    window.location.replace(portal.login)
  }
}
