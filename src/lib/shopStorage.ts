import type { ShopSaveState } from '../types/shop'

const LOCAL_SHOP_KEY = 'stewling_shop_sim_save_v1'

export function loadLocalShopSave(): ShopSaveState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(LOCAL_SHOP_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ShopSaveState
    if (!parsed || typeof parsed.cashGbp !== 'number' || typeof parsed.day !== 'number') {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function saveLocalShopSave(state: ShopSaveState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(LOCAL_SHOP_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalShopSave(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(LOCAL_SHOP_KEY)
  } catch {
    // Ignore
  }
}
