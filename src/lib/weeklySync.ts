const LAST_SYNC_COOKIE = 'stewling_last_sync'
const MAX_TIMEOUT_MS = 6 * 60 * 60 * 1000 // 6h safe chunked wakeup interval

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const prefix = `${name}=`
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      try {
        return decodeURIComponent(trimmed.slice(prefix.length))
      } catch {
        return trimmed.slice(prefix.length)
      }
    }
  }
  return null
}

function writeCookie(name: string, value: string) {
  if (typeof document === 'undefined') return
  const maxAge = 60 * 60 * 24 * 365
  document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${maxAge}; Path=/; SameSite=Lax`
}

/**
 * Returns the exact next Sunday 00:00:00.000 (local midnight) after `from`.
 */
export function getNextSundayMidnight(from = new Date()): Date {
  const next = new Date(from.getTime())
  next.setHours(0, 0, 0, 0)
  const day = next.getDay() // 0 = Sunday
  const daysUntilSunday = day === 0 ? 7 : 7 - day
  next.setDate(next.getDate() + daysUntilSunday)
  return next
}

/**
 * Returns the most recent Sunday 00:00:00.000 on or before `from`.
 */
export function getLastSundayMidnight(from = new Date()): Date {
  const prev = new Date(from.getTime())
  prev.setHours(0, 0, 0, 0)
  prev.setDate(prev.getDate() - prev.getDay())
  return prev
}

export function getLastBrowserSyncTime(): Date | null {
  const raw = readCookie(LAST_SYNC_COOKIE)
  if (!raw) return null
  const ms = Number.parseInt(raw, 10)
  return Number.isFinite(ms) && ms > 0 ? new Date(ms) : null
}

export function recordBrowserSyncTime(date = new Date()) {
  writeCookie(LAST_SYNC_COOKIE, String(date.getTime()))
}

export function isDueForSundaySync(now = new Date()): boolean {
  const last = getLastBrowserSyncTime()
  if (!last) return true
  return last.getTime() < getLastSundayMidnight(now).getTime()
}

export function formatSyncDate(date: Date): string {
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/**
 * Schedules a recurring callback that fires automatically every Sunday at 00:00 (midnight).
 * Returns a cleanup function.
 */
export function scheduleSundayMidnightCheck(onTrigger: () => void): () => void {
  let timerId: number | null = null
  let disposed = false

  const arm = () => {
    if (disposed) return
    const now = new Date()
    const target = getNextSundayMidnight(now)
    const remaining = target.getTime() - now.getTime()

    if (remaining <= 1000) {
      onTrigger()
      timerId = window.setTimeout(arm, 2000)
      return
    }

    const delay = Math.min(remaining, MAX_TIMEOUT_MS)
    timerId = window.setTimeout(() => {
      if (disposed) return
      if (Date.now() >= target.getTime() - 500) {
        onTrigger()
        timerId = window.setTimeout(arm, 2000)
      } else {
        arm()
      }
    }, delay)
  }

  arm()

  return () => {
    disposed = true
    if (timerId !== null) {
      window.clearTimeout(timerId)
    }
  }
}
