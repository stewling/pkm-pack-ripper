import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { PackCard, SavedBinderEntry } from '../types'
import type { AuthUserSummary, ShopSaveState } from '../types/shop'

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || ''
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || ''

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

function deriveUsername(email: string, meta?: Record<string, unknown>): string {
  const raw = typeof meta?.username === 'string' ? meta.username.trim() : ''
  if (raw.length >= 2) return raw
  const handle = email.split('@')[0]?.replace(/[^a-zA-Z0-9_-]/g, '') || 'Collector'
  return handle.slice(0, 24)
}

export async function getCurrentAuthUser(): Promise<AuthUserSummary | null> {
  if (!supabase) return null
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) return null
  const email = data.user.email || ''
  let username = deriveUsername(email, data.user.user_metadata)
  const { data: profile } = await supabase
    .from('profiles')
    .select('username')
    .eq('id', data.user.id)
    .maybeSingle()
  if (profile?.username) {
    username = profile.username
  }
  return {
    id: data.user.id,
    email,
    username,
  }
}

export function subscribeToAuthChanges(
  callback: (user: AuthUserSummary | null) => void,
): () => void {
  if (!supabase) return () => {}
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    if (!session?.user) {
      callback(null)
      return
    }
    const u = session.user
    callback({
      id: u.id,
      email: u.email || '',
      username: deriveUsername(u.email || '', u.user_metadata),
    })
  })
  return () => data.subscription.unsubscribe()
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<{ user: AuthUserSummary | null; error: string | null }> {
  if (!supabase) return { user: null, error: 'Supabase is not configured in this environment.' }
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })
  if (error) return { user: null, error: error.message }
  if (!data.user) return { user: null, error: 'Unable to load account.' }
  return {
    user: {
      id: data.user.id,
      email: data.user.email || email.trim(),
      username: deriveUsername(data.user.email || email.trim(), data.user.user_metadata),
    },
    error: null,
  }
}

export async function signUpWithEmail(
  username: string,
  email: string,
  password: string,
): Promise<{ user: AuthUserSummary | null; needsConfirmation: boolean; error: string | null }> {
  if (!supabase) {
    return {
      user: null,
      needsConfirmation: false,
      error: 'Supabase is not configured in this environment.',
    }
  }
  const cleanUser = username.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 28)
  if (cleanUser.length < 2) {
    return {
      user: null,
      needsConfirmation: false,
      error: 'Username must be at least 2 letters or numbers.',
    }
  }
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { username: cleanUser },
    },
  })
  if (error) return { user: null, needsConfirmation: false, error: error.message }
  if (!data.user) {
    return { user: null, needsConfirmation: false, error: 'Account creation failed.' }
  }
  const hasSession = Boolean(data.session)
  return {
    user: hasSession
      ? {
          id: data.user.id,
          email: data.user.email || email.trim(),
          username: cleanUser,
        }
      : null,
    needsConfirmation: !hasSession,
    error: null,
  }
}

export async function sendPasswordReset(email: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' }
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: window.location.origin,
  })
  return { error: error ? error.message : null }
}

export async function signOutAccount(): Promise<void> {
  if (!supabase) return
  await supabase.auth.signOut()
}

/* ============================================================================
 * Free Rip Cloud Binder Sync
 * ============================================================================ */

export function mergeBinderEntries(
  localEntries: SavedBinderEntry[],
  cloudEntries: SavedBinderEntry[],
): SavedBinderEntry[] {
  const byId = new Map<string, SavedBinderEntry>()
  for (const entry of cloudEntries) {
    byId.set(entry.card.id, entry)
  }
  for (const local of localEntries) {
    const existing = byId.get(local.card.id)
    if (!existing) {
      byId.set(local.card.id, local)
    } else {
      byId.set(local.card.id, {
        card: local.lastPulledAt >= existing.lastPulledAt ? local.card : existing.card,
        count: Math.max(existing.count, local.count),
        firstPulledAt: Math.min(existing.firstPulledAt, local.firstPulledAt),
        lastPulledAt: Math.max(existing.lastPulledAt, local.lastPulledAt),
      })
    }
  }
  return Array.from(byId.values()).sort((a, b) => b.lastPulledAt - a.lastPulledAt)
}

export async function loadCloudBinder(
  userId: string,
): Promise<{ entries: SavedBinderEntry[]; packsOpened: number } | null> {
  if (!supabase) return null
  const [binderRes, statsRes] = await Promise.all([
    supabase
      .from('free_rip_binders')
      .select('card_id, count, card_json, first_pulled_at, last_pulled_at')
      .eq('user_id', userId),
    supabase.from('free_rip_stats').select('packs_opened').eq('user_id', userId).maybeSingle(),
  ])

  if (binderRes.error) {
    console.warn('[supabase] Failed to load cloud binder:', binderRes.error.message)
    return null
  }

  const entries: SavedBinderEntry[] = (binderRes.data || [])
    .map((row) => {
      const card = row.card_json as PackCard | null
      if (!card || !card.id) return null
      return {
        card,
        count: Math.max(1, Number(row.count) || 1),
        firstPulledAt: new Date(row.first_pulled_at).getTime() || Date.now(),
        lastPulledAt: new Date(row.last_pulled_at).getTime() || Date.now(),
      }
    })
    .filter((e): e is SavedBinderEntry => e !== null)

  const packsOpened = Math.max(0, Number(statsRes.data?.packs_opened) || 0)
  return { entries, packsOpened }
}

export async function syncBinderCardsToCloud(
  userId: string,
  entries: SavedBinderEntry[],
  packsOpened: number,
): Promise<boolean> {
  if (!supabase) return false
  try {
    if (entries.length > 0) {
      const rows = entries.map((e) => ({
        user_id: userId,
        card_id: e.card.id,
        count: e.count,
        card_json: e.card,
        first_pulled_at: new Date(e.firstPulledAt || Date.now()).toISOString(),
        last_pulled_at: new Date(e.lastPulledAt || Date.now()).toISOString(),
      }))
      // Batch in chunks of 200 to stay well under payload limits
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await supabase
          .from('free_rip_binders')
          .upsert(rows.slice(i, i + 200), { onConflict: 'user_id,card_id' })
        if (error) throw error
      }
    }

    const { error: statsErr } = await supabase.from('free_rip_stats').upsert(
      {
        user_id: userId,
        packs_opened: Math.max(0, Math.floor(packsOpened)),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    if (statsErr) throw statsErr
    return true
  } catch (err) {
    console.warn('[supabase] Failed to sync binder to cloud:', err)
    return false
  }
}

export async function clearCloudBinder(userId: string): Promise<void> {
  if (!supabase) return
  await Promise.all([
    supabase.from('free_rip_binders').delete().eq('user_id', userId),
    supabase
      .from('free_rip_stats')
      .upsert({ user_id: userId, packs_opened: 0, updated_at: new Date().toISOString() }),
  ])
}

/* ============================================================================
 * Card Shop Simulator Cloud Save
 * ============================================================================ */

export async function loadCloudShopSave(userId: string): Promise<ShopSaveState | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('shop_saves')
    .select('save_json')
    .eq('user_id', userId)
    .maybeSingle()

  if (error || !data?.save_json) return null
  return data.save_json as ShopSaveState
}

export async function saveCloudShopSave(
  userId: string,
  save: ShopSaveState,
  netWorthGbp: number,
): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('shop_saves').upsert(
    {
      user_id: userId,
      save_json: save,
      cash_gbp: Number(save.cashGbp.toFixed(2)),
      net_worth_gbp: Number(netWorthGbp.toFixed(2)),
      day_number: save.day,
      shop_level: Math.floor(save.shopXp / 100) + 1,
      packs_ripped: save.packsRipped,
      cards_graded: save.cardsGraded,
      packs_graded: save.packsGraded,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  )
  if (error) {
    console.warn('[supabase] Failed to save shop state:', error.message)
    return false
  }
  return true
}
