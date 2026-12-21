import type { ApiSeller } from './api'

// Login returns the seller plus a signed token; both are kept here and the
// token is sent as a Bearer header on every seller API call.
const STORAGE_KEY = 'seller-portal:seller'

type StoredSeller = ApiSeller & { token?: string }

// A session without a token (saved before server-side auth existed) counts as signed out.
export function getStoredSeller(): StoredSeller | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const seller = raw ? (JSON.parse(raw) as StoredSeller) : null
    return seller?.token ? seller : null
  } catch {
    return null
  }
}

export function getSellerToken(): string | null {
  return getStoredSeller()?.token ?? null
}

// Profile/avatar saves pass the seller without a token; keep the current one.
export function setStoredSeller(seller: StoredSeller) {
  try {
    const token = seller.token ?? getSellerToken()
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...seller, token }))
  } catch {
    // Storage unavailable (private browsing, quota) — login still succeeds,
    // just won't persist across a reload.
  }
}

export function clearStoredSeller() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore — nothing to clear if storage isn't available.
  }
}
