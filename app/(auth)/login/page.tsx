'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    })

    if (res.ok) {
      router.push('/browse')
    } else {
      const data = await res.json()
      setError(data.error ?? 'Invalid password')
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(0,229,160,0.08) 0%, var(--bg-base) 70%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}>
      {/* Subtle grid */}
      <div style={{
        position: 'fixed', inset: 0, pointerEvents: 'none',
        backgroundImage: 'linear-gradient(var(--border-subtle) 1px, transparent 1px), linear-gradient(90deg, var(--border-subtle) 1px, transparent 1px)',
        backgroundSize: '48px 48px',
        maskImage: 'radial-gradient(ellipse 60% 60% at 50% 50%, black 30%, transparent 100%)',
      }} />

      <div style={{ width: '100%', maxWidth: '400px', position: 'relative', padding: '0 16px' }}>
        {/* Logo mark */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: '52px', height: '52px', borderRadius: '14px',
            background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
            marginBottom: '20px',
          }}>
            <img src="/logo.svg" alt="Quickscope" style={{ width: '32px', height: '32px' }} />
          </div>
          <h1 style={{ fontFamily: "var(--font-orbitron), sans-serif", fontSize: '24px', fontWeight: 900, letterSpacing: '0.15em', textTransform: 'uppercase' as const, color: 'var(--text-primary)', margin: '0 0 6px' }}>
            Quickscope
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
            Griffin Gaming Partners · Internal
          </p>
        </div>

        {/* Card */}
        <div style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderRadius: '16px',
          padding: '32px',
          boxShadow: '0 8px 48px rgba(0,0,0,0.4)',
        }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '8px', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter team password"
                autoFocus
                required
                style={{
                  width: '100%', padding: '10px 14px', fontSize: '14px',
                  background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                  borderRadius: '8px', color: 'var(--text-primary)', outline: 'none',
                  transition: 'border-color 0.15s',
                }}
                onFocus={(e) => e.target.style.borderColor = 'var(--accent)'}
                onBlur={(e) => e.target.style.borderColor = 'var(--border)'}
              />
            </div>

            {error && (
              <p style={{ fontSize: '13px', color: 'var(--red)', margin: 0 }}>{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%', padding: '11px', fontSize: '14px', fontWeight: 600,
                background: loading ? 'var(--accent-dim)' : 'var(--accent)',
                color: loading ? 'var(--accent)' : '#0d1117',
                border: '1px solid ' + (loading ? 'var(--accent-border)' : 'transparent'),
                borderRadius: '8px', cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'all 0.15s', letterSpacing: '0.2px',
              }}
            >
              {loading ? 'Signing in...' : 'Sign in →'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
