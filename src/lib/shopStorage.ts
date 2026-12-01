import type { ShopSaveState } from '../types/shop'

const LOCAL_SHOP_KEY = 'stewling_shop_sim_save_v1'

function normalizeCert(cert?: string): string | undefined {
  if (!cert) return cert
  return cert.replace(/^(ACE|STW)-/i, 'ST-')
}

export function normalizeLegacyGradingText(text: string): string {
  return text
    .replace(/\bACE Grading Lab\b/gi, 'Stewling Grading')
    .replace(/\bACE Grading\b/gi, 'Stewling Grading')
    .replace(/\bACE\s+(\d+)\s+Art Label\b/gi, 'Stewling $1 Art Slab')
    .replace(/\bACE Art Label\b/gi, 'Stewling Art Slab')
    .replace(/\bACE\s+(\d+)\b/gi, 'Stewling $1')
    .replace(/\bACE Slabs?\b/gi, (m) => (m.endsWith('s') ? 'Stewling Slabs' : 'Stewling Slab'))
}

export function loadLocalShopSave(): ShopSaveState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(LOCAL_SHOP_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ShopSaveState
    if (!parsed || typeof parsed.cashGbp !== 'number' || typeof parsed.day !== 'number') {
      return null
    }
    // Migrate any older slab serial numbers & legacy branding strings
    if (Array.isArray(parsed.inventory)) {
      for (const item of parsed.inventory) {
        if (item.grade?.certNumber) {
          item.grade.certNumber = normalizeCert(item.grade.certNumber) || item.grade.certNumber
          item.grade.company = 'STEWLING'
        }
      }
    }
    if (Array.isArray(parsed.gradingOrders)) {
      for (const order of parsed.gradingOrders) {
        if (order.pendingGrade?.certNumber) {
          order.pendingGrade.certNumber =
            normalizeCert(order.pendingGrade.certNumber) || order.pendingGrade.certNumber
          order.pendingGrade.company = 'STEWLING'
        }
      }
    }
    if (Array.isArray(parsed.dailyCounter)) {
      for (const listing of parsed.dailyCounter) {
        if (listing.tag) {
          listing.tag = normalizeLegacyGradingText(listing.tag)
        }
        if (listing.grade?.certNumber) {
          listing.grade.certNumber =
            normalizeCert(listing.grade.certNumber) || listing.grade.certNumber
          listing.grade.company = 'STEWLING'
        }
      }
    }
    if (Array.isArray(parsed.transactions)) {
      for (const tx of parsed.transactions) {
        if (tx.description) {
          tx.description = normalizeLegacyGradingText(tx.description)
        }
      }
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
