'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useUpload } from '@/lib/upload-context'

const NAV = [
  { href: '/ingest', label: 'Input Metrics' },
  { href: '/benchmark', label: 'Benchmark' },
  { href: '/browse', label: 'Review Metrics' },
]

export default function AppNav() {
  const pathname = usePathname()
  const router = useRouter()
  const { isUploading, uploadFile } = useUpload()

  async function handleLogout() {
    await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    })
    router.push('/login')
  }

  return (
    <nav style={{
      height: '56px',
      borderBottom: '1px solid var(--border)',
      background: 'rgba(13,17,23,0.85)',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 24px',
      position: 'sticky',
      top: 0,
      zIndex: 50,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '32px' }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none' }}>
          <img src="/logo.svg" alt="" style={{ width: '20px', height: '20px' }} />
          <span style={{ fontFamily: "var(--font-orbitron), sans-serif", fontWeight: 700, fontSize: '13px', letterSpacing: '0.15em', textTransform: 'uppercase' as const, color: 'var(--text-primary)' }}>
            Quickscope
          </span>
        </Link>

        <div style={{ display: 'flex', gap: '2px' }}>
          {NAV.map(({ href, label }) => {
            const active = pathname === href
            const showDot = href === '/ingest' && isUploading
            return (
              <Link
                key={href}
                href={href}
                title={showDot ? `Processing: ${uploadFile ?? 'file'}` : undefined}
                style={{
                  padding: '6px 14px',
                  borderRadius: '7px',
                  fontSize: '13px',
                  fontWeight: active ? 600 : 400,
                  textDecoration: 'none',
                  background: active ? 'var(--bg-elevated)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  border: active ? '1px solid var(--border)' : '1px solid transparent',
                  transition: 'all 0.15s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {label}
                {showDot && (
                  <span style={{
                    display: 'inline-block',
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: '#58a6ff',
                    animation: 'navDotPulse 1s ease-in-out infinite',
                    flexShrink: 0,
                  }} />
                )}
              </Link>
            )
          })}
        </div>

        <style>{`
          @keyframes navDotPulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.3; }
          }
        `}</style>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'var(--font-geist-mono)' }}>
          GGP · Internal
        </span>
        <button
          onClick={handleLogout}
          style={{
            fontSize: '12px', color: 'var(--text-muted)', background: 'none',
            border: 'none', cursor: 'pointer', padding: '4px 8px',
            borderRadius: '6px', transition: 'color 0.15s',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--text-secondary)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
        >
          Sign out
        </button>
      </div>
    </nav>
  )
}
