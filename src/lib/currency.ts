export interface ExchangeRates {
  /** Multiplier to convert 1 USD -> GBP */
  usdToGbp: number
  /** Multiplier to convert 1 EUR -> USD (so eur * eurToUsd * usdToGbp === eur in GBP) */
  eurToUsd: number
  updatedAt: string | null
  source: 'live' | 'cache' | 'fallback'
}

const FX_STORAGE_KEY = 'stewling_fx_rates_v1'
const FX_TTL_MS = 12 * 60 * 60 * 1000 // Refresh live exchange rate every 12 hours
const FX_API_URL = 'https://open.er-api.com/v6/latest/USD'

const FALLBACK_RATES: ExchangeRates = {
  usdToGbp: 0.763,
  eurToUsd: 1.095,
  updatedAt: null,
  source: 'fallback',
}

let activeRates: ExchangeRates = loadCachedRates() ?? { ...FALLBACK_RATES }
let ratesPromise: Promise<ExchangeRates> | null = null

function loadCachedRates(): ExchangeRates | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(FX_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as {
      usdToGbp?: number
      eurToUsd?: number
      updatedAt?: string
      fetchedAtMs?: number
    }
    if (
      typeof parsed.usdToGbp === 'number' &&
      parsed.usdToGbp > 0.3 &&
      parsed.usdToGbp < 2 &&
      typeof parsed.eurToUsd === 'number' &&
      parsed.eurToUsd > 0.5 &&
      parsed.eurToUsd < 2 &&
      typeof parsed.fetchedAtMs === 'number' &&
      Date.now() - parsed.fetchedAtMs < FX_TTL_MS
    ) {
      return {
        usdToGbp: parsed.usdToGbp,
        eurToUsd: parsed.eurToUsd,
        updatedAt: parsed.updatedAt ?? null,
        source: 'cache',
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return null
}

function saveCachedRates(rates: ExchangeRates): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(
      FX_STORAGE_KEY,
      JSON.stringify({
        usdToGbp: rates.usdToGbp,
        eurToUsd: rates.eurToUsd,
        updatedAt: rates.updatedAt,
        fetchedAtMs: Date.now(),
      }),
    )
  } catch {
    // Ignore storage write errors
  }
}

export async function ensureExchangeRatesLoaded(): Promise<ExchangeRates> {
  if (activeRates.source === 'live' || activeRates.source === 'cache') {
    return activeRates
  }
  if (ratesPromise) return ratesPromise

  ratesPromise = (async () => {
    try {
      const res = await fetch(FX_API_URL)
      if (res.ok) {
        const data = (await res.json()) as {
          time_last_update_utc?: string
          rates?: Record<string, number>
        }
        const gbp = data.rates?.GBP
        const eur = data.rates?.EUR
        if (typeof gbp === 'number' && gbp > 0.3 && gbp < 2) {
          const eurToUsd =
            typeof eur === 'number' && eur > 0.3 && eur < 2 ? 1 / eur : FALLBACK_RATES.eurToUsd
          activeRates = {
            usdToGbp: gbp,
            eurToUsd,
            updatedAt: data.time_last_update_utc ?? new Date().toISOString(),
            source: 'live',
          }
          saveCachedRates(activeRates)
        }
      }
    } catch {
      // Keep cached or fallback rate cleanly
    }
    return activeRates
  })()

  return ratesPromise
}

export function getExchangeRates(): ExchangeRates {
  return activeRates
}

export function usdToGbp(usd: number): number {
  return Math.round(usd * activeRates.usdToGbp * 100) / 100
}

export function eurToUsd(eur: number): number {
  return Math.round(eur * activeRates.eurToUsd * 100) / 100
}

export function formatGbp(amountGbp: number): string {
  const neg = amountGbp < 0
  const formatted = Math.abs(amountGbp).toLocaleString('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${neg ? '-' : ''}£${formatted}`
}

export function formatUsdAsGbp(amountUsd: number): string {
  return formatGbp(usdToGbp(amountUsd))
}
