import { useState } from 'react'
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react'
import type { AuthUserSummary } from '../types/shop'
import {
  isSupabaseConfigured,
  sendPasswordReset,
  signInWithEmail,
  signOutAccount,
  signUpWithEmail,
} from '../lib/supabase'

interface AuthModalProps {
  user: AuthUserSummary | null
  localBinderCount: number
  localPacksCount: number
  shopDay: number
  shopCashGbp: number
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error'
  onClose: () => void
  onAuthenticated: (user: AuthUserSummary) => void
  onSignedOut: () => void
  onForceSyncNow: () => Promise<void>
}

export function AuthModal({
  user,
  localBinderCount,
  localPacksCount,
  shopDay,
  shopCashGbp,
  syncStatus,
  onClose,
  onAuthenticated,
  onSignedOut,
  onForceSyncNow,
}: AuthModalProps) {
  const [tab, setTab] = useState<'signin' | 'signup' | 'reset'>('signin')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [infoMsg, setInfoMsg] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setInfoMsg(null)
    setBusy(true)

    try {
      if (tab === 'signin') {
        const res = await signInWithEmail(email, password)
        if (res.error || !res.user) {
          setErrorMsg(res.error || 'Sign in failed.')
        } else {
          onAuthenticated(res.user)
          onClose()
        }
      } else if (tab === 'signup') {
        const res = await signUpWithEmail(username, email, password)
        if (res.error) {
          setErrorMsg(res.error)
        } else if (res.needsConfirmation) {
          setInfoMsg(
            'Account created! Check your inbox for the confirmation link, then sign in to sync your binder & Card Shop.',
          )
          setTab('signin')
        } else if (res.user) {
          onAuthenticated(res.user)
          onClose()
        }
      } else {
        const res = await sendPasswordReset(email)
        if (res.error) {
          setErrorMsg(res.error)
        } else {
          setInfoMsg('Password reset link sent — check your email inbox.')
        }
      }
    } finally {
      setBusy(false)
    }
  }

  const handleSignOut = async () => {
    setBusy(true)
    try {
      await signOutAccount()
      onSignedOut()
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel auth-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <div className="auth-header-icon">
              {user ? <Cloud size={20} /> : isSupabaseConfigured ? <User size={20} /> : <CloudOff size={20} />}
            </div>
            <div>
              <h2>{user ? 'Collector Account' : 'Collector Account & Cloud Sync'}</h2>
              <p>
                {user
                  ? 'Your Free Rip Binder & Card Shop Simulator sync automatically via Supabase'
                  : isSupabaseConfigured
                    ? 'Sign in or register to sync your Binder, packs ripped & Card Shop across devices'
                    : 'Running in Local Guest Demo Mode — connect Supabase anytime for cloud accounts'}
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close account modal">
            <X size={18} />
          </button>
        </div>

        <div className="auth-modal-body">
          {user ? (
            <div className="auth-profile-card">
              <div className="auth-profile-top">
                <div className="auth-avatar-circle">{user.username.slice(0, 2).toUpperCase()}</div>
                <div className="auth-profile-meta">
                  <strong>{user.username}</strong>
                  <span>{user.email}</span>
                </div>
                <span className={`auth-sync-pill status-${syncStatus}`}>
                  <CheckCircle2 size={13} />
                  {syncStatus === 'syncing'
                    ? 'Syncing...'
                    : syncStatus === 'error'
                      ? 'Sync Retry'
                      : 'Cloud Synced'}
                </span>
              </div>

              <div className="auth-stats-grid tabular-nums">
                <div className="auth-stat-box">
                  <span>Free Rip Binder</span>
                  <strong>{localBinderCount} unique cards</strong>
                </div>
                <div className="auth-stat-box">
                  <span>Free Packs Ripped</span>
                  <strong>{localPacksCount} packs</strong>
                </div>
                <div className="auth-stat-box">
                  <span>Card Shop Day</span>
                  <strong>Day {shopDay}</strong>
                </div>
                <div className="auth-stat-box">
                  <span>Shop Cash</span>
                  <strong>£{shopCashGbp.toFixed(2)}</strong>
                </div>
              </div>

              <div className="auth-profile-actions">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={busy || syncStatus === 'syncing'}
                  onClick={() => void onForceSyncNow()}
                >
                  <RefreshCw size={15} />
                  <span>Sync Now</span>
                </button>
                <button
                  type="button"
                  className="btn-danger-ghost"
                  disabled={busy}
                  onClick={() => void handleSignOut()}
                >
                  <LogOut size={15} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : !isSupabaseConfigured ? (
            <div className="auth-guest-setup">
              <div className="auth-guest-banner">
                <ShieldCheck size={20} />
                <div>
                  <strong>Guest Demo Mode Active (Local Browser Save)</strong>
                  <p>
                    All features — including <strong>Free Rip</strong> and the full{' '}
                    <strong>Card Shop &amp; Stewling Grading Simulator</strong> — work immediately and
                    save automatically in your browser.
                  </p>
                </div>
              </div>

              <div className="auth-setup-steps">
                <h3>Enable Multi-Device Supabase Accounts</h3>
                <ol>
                  <li>
                    Create a free project at <code>supabase.com</code>
                  </li>
                  <li>
                    Run <code>supabase/migrations/001_accounts_and_shop.sql</code> in the Supabase
                    SQL Editor
                  </li>
                  <li>
                    Copy <code>.env.example</code> to <code>.env.local</code> and add{' '}
                    <code>VITE_SUPABASE_URL</code> &amp; <code>VITE_SUPABASE_ANON_KEY</code>
                  </li>
                  <li>Restart Vite — Sign Up, Sign In &amp; Cloud Sync activate automatically!</li>
                </ol>
              </div>

              <div className="auth-stats-grid tabular-nums">
                <div className="auth-stat-box">
                  <span>Local Binder</span>
                  <strong>{localBinderCount} cards</strong>
                </div>
                <div className="auth-stat-box">
                  <span>Local Shop Save</span>
                  <strong>
                    Day {shopDay} · £{shopCashGbp.toFixed(2)}
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="segmented-tabs auth-tabs">
                <button
                  type="button"
                  className={tab === 'signin' ? 'active' : ''}
                  onClick={() => {
                    setTab('signin')
                    setErrorMsg(null)
                  }}
                >
                  <LogIn size={14} /> Sign In
                </button>
                <button
                  type="button"
                  className={tab === 'signup' ? 'active' : ''}
                  onClick={() => {
                    setTab('signup')
                    setErrorMsg(null)
                  }}
                >
                  <UserPlus size={14} /> Create Account
                </button>
                <button
                  type="button"
                  className={tab === 'reset' ? 'active' : ''}
                  onClick={() => {
                    setTab('reset')
                    setErrorMsg(null)
                  }}
                >
                  <KeyRound size={14} /> Reset
                </button>
              </div>

              {errorMsg && <div className="auth-alert auth-alert-error">{errorMsg}</div>}
              {infoMsg && <div className="auth-alert auth-alert-info">{infoMsg}</div>}

              <form className="auth-form" onSubmit={handleSubmit}>
                {tab === 'signup' && (
                  <label className="auth-field">
                    <span>Collector Username</span>
                    <div className="auth-input-wrap">
                      <User size={15} />
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={28}
                        placeholder="e.g. AshCollectorUK"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                      />
                    </div>
                  </label>
                )}

                <label className="auth-field">
                  <span>Email Address</span>
                  <div className="auth-input-wrap">
                    <Mail size={15} />
                    <input
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </label>

                {tab !== 'reset' && (
                  <label className="auth-field">
                    <span>Password</span>
                    <div className="auth-input-wrap">
                      <KeyRound size={15} />
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="Minimum 6 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                  </label>
                )}

                <button type="submit" className="btn-primary auth-submit-btn" disabled={busy}>
                  {busy
                    ? 'Please wait...'
                    : tab === 'signin'
                      ? 'Sign In & Sync Account'
                      : tab === 'signup'
                        ? 'Create Account & Save Progress'
                        : 'Send Password Reset Email'}
                </button>
              </form>

              <p className="auth-merge-note">
                Existing local pulls ({localBinderCount} binder cards) and Guest Shop progress
                automatically merge into your account when you sign in.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
