import type { ApiAdmin } from './api'

// Login returns the admin plus a signed token; both are kept here and the
// token is sent as a Bearer header on every admin API call.
const STORAGE_KEY = 'admin-portal:admin'
// Survives log out, so the sign-in form starts with the admin's current email
// (including one just changed in Profile settings).
const LAST_EMAIL_KEY = 'admin-portal:last-email'

type StoredAdmin = ApiAdmin & { token?: string }

// A session without a token (saved before server-side auth existed) counts as signed out.
export function getStoredAdmin(): StoredAdmin | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const admin = raw ? (JSON.parse(raw) as StoredAdmin) : null
    return admin?.token ? admin : null
  } catch {
    return null
  }
}

export function getAdminToken(): string | null {
  return getStoredAdmin()?.token ?? null
}

// Profile saves pass the admin without a token; keep the current one.
export function setStoredAdmin(admin: StoredAdmin) {
  try {
    const token = admin.token ?? getAdminToken()
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...admin, token }))
    localStorage.setItem(LAST_EMAIL_KEY, admin.email)
  } catch {
    // Storage unavailable (private browsing, quota) — login still succeeds,
    // just won't persist across a reload.
  }
}

export function clearStoredAdmin() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore — nothing to clear if storage isn't available.
  }
}

export function getLastAdminEmail(): string {
  try {
    return localStorage.getItem(LAST_EMAIL_KEY) ?? ''
  } catch {
    return ''
  }
}
