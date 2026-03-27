'use client'

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import GridBackground from './GridBackground'
import { GENRES, PLATFORMS, STAGES, GEOS } from '@/lib/constants'

interface StatRow {
  median: number
  p25: number
  p75: number
  count: number
}

interface QueryResponse {
  explanation: string
  filters: Record<string, unknown>
  count: number
  stats: Record<string, StatRow | null>
  records: Record<string, unknown>[]
}

const METRIC_LABELS: Record<string, string> = {
  d1Retention: 'D1 Retention',
  d7Retention: 'D7 Retention',
  d14Retention: 'D14 Retention',
  d30Retention: 'D30 Retention',
  d60Retention: 'D60 Retention',
  d90Retention: 'D90 Retention',
  d7Roas: 'D7 ROAS',
  d14Roas: 'D14 ROAS',
  d30Roas: 'D30 ROAS',
  d60Roas: 'D60 ROAS',
  d90Roas: 'D90 ROAS',
  d180Roas: 'D180 ROAS',
  d365Roas: 'D365 ROAS',
  cpi: 'CPI',
  ltv: 'LTV',
  uaSpend: 'UA Spend',
  revenue: 'Revenue',
  arpu: 'ARPU',
}

const IS_PCT = new Set(['d1Retention','d7Retention','d14Retention','d30Retention','d60Retention','d90Retention','d7Roas','d14Roas','d30Roas','d60Roas','d90Roas','d180Roas','d365Roas'])
const IS_USD = new Set(['cpi','ltv','uaSpend','revenue','arpu'])
const IS_INT = new Set(['dau','mau'])

function fmt(key: string, v: number) {
  if (IS_PCT.has(key)) return `${v.toFixed(1)}%`
  if (IS_USD.has(key)) {
    if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`
    if (v >= 1000) return `$${(v / 1000).toFixed(1)}K`
    return `$${v.toFixed(2)}`
  }
  if (IS_INT.has(key)) {
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
    if (v >= 1000) return `${(v / 1000).toFixed(1)}K`
    return v.toLocaleString()
  }
  return v.toLocaleString()
}

const NAV_CARDS = [
  {
    href: '/ingest',
    label: 'Input Metrics',
    description: 'Upload files or enter data manually',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
        <polyline points="17 8 12 3 7 8"/>
        <line x1="12" y1="3" x2="12" y2="15"/>
      </svg>
    ),
  },
  {
    href: '/benchmark',
    label: 'Benchmark',
    description: 'Compare a company vs. DB peers',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="20" x2="18" y2="10"/>
        <line x1="12" y1="20" x2="12" y2="4"/>
        <line x1="6" y1="20" x2="6" y2="14"/>
      </svg>
    ),
  },
  {
    href: '/browse',
    label: 'Review Metrics',
    description: 'Browse and filter the full database',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
        <line x1="3" y1="9" x2="21" y2="9"/>
        <line x1="3" y1="15" x2="21" y2="15"/>
        <line x1="9" y1="9" x2="9" y2="21"/>
      </svg>
    ),
  },
]

export default function HomeContent() {
  const [nlQuery, setNlQuery] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [filters, setFilters] = useState({ genre: '', platform: '', stage: '', geo: '' })
  const [result, setResult] = useState<QueryResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const resultsRef = useRef<HTMLDivElement>(null)

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 160) + 'px'
  }, [nlQuery])

  // Scroll to results when they arrive
  useEffect(() => {
    if (result && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [result])

  async function runQuery(e?: React.FormEvent) {
    e?.preventDefault()
    if (!nlQuery.trim() && !Object.values(filters).some(Boolean)) return
    setLoading(true)
    setError('')
    setResult(null)

    const body: Record<string, unknown> = {}
    if (nlQuery.trim()) body.query = nlQuery.trim()

    const activeFilters: Record<string, string> = {}
    if (filters.genre) activeFilters.genre = filters.genre
    if (filters.platform) activeFilters.platform = filters.platform
    if (filters.stage) activeFilters.stage = filters.stage
    if (filters.geo) activeFilters.geo = filters.geo
    if (Object.keys(activeFilters).length) body.filters = activeFilters

    const res = await fetch('/api/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    if (!res.ok) {
      const data = await res.json()
      setError(data.error ?? 'Query failed')
    } else {
      setResult(await res.json())
    }
    setLoading(false)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      runQuery()
    }
  }

  const statsEntries = result
    ? (Object.entries(result.stats).filter(([, v]) => v !== null) as [string, StatRow][])
    : []

  const hasActiveFilters = Object.values(filters).some(Boolean)

  return (
    <>
      <GridBackground />

      {/* Page content — sits above the grid */}
      <div style={{
        position: 'relative',
        zIndex: 1,
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '72px 24px 80px',
      }}>

        {/* Hero */}
        <div style={{ textAlign: 'center', marginBottom: '44px' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '56px',
            height: '56px',
            background: 'var(--accent-dim)',
            border: '1px solid var(--accent-border)',
            borderRadius: '14px',
            marginBottom: '20px',
            boxShadow: '0 0 32px rgba(0,229,160,0.12)',
          }}>
            <img src="/logo.svg" alt="" style={{ width: '28px', height: '28px' }} />
          </div>
          <h1 style={{
            fontFamily: "var(--font-orbitron), sans-serif",
            fontSize: '28px',
            fontWeight: 900,
            color: 'var(--text-primary)',
            letterSpacing: '0.15em',
            textTransform: 'uppercase' as const,
            margin: '0 0 8px',
            lineHeight: 1.2,
          }}>
            Quickscope
          </h1>
          <p style={{
            fontSize: '14px',
            color: 'var(--text-secondary)',
            margin: 0,
            letterSpacing: '-0.1px',
          }}>
            Gaming benchmark intelligence — Griffin Gaming Partners
          </p>
        </div>

        {/* Query box */}
        <div style={{ width: '100%', maxWidth: '700px' }}>
          <form onSubmit={runQuery}>
            <div style={{
              background: 'rgba(22,27,34,0.88)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: '1px solid var(--border)',
              borderRadius: '18px',
              padding: '18px 18px 14px',
              boxShadow: '0 8px 40px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.03)',
              transition: 'border-color 0.2s',
            }}
              onFocusCapture={(e) => {
                const el = e.currentTarget as HTMLElement
                el.style.borderColor = 'rgba(48,54,61,0.8)'
              }}
              onBlurCapture={(e) => {
                const el = e.currentTarget as HTMLElement
                el.style.borderColor = 'var(--border)'
              }}
            >
              <textarea
                ref={textareaRef}
                value={nlQuery}
                onChange={(e) => setNlQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask Quickscope anything..."
                rows={1}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  resize: 'none',
                  fontSize: '15px',
                  lineHeight: '1.6',
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font-geist-sans)',
                  padding: '4px 4px 8px',
                  minHeight: '32px',
                  maxHeight: '160px',
                  overflow: 'auto',
                }}
              />
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: '12px',
                marginTop: '4px',
              }}>
                <button
                  type="button"
                  onClick={() => setShowFilters(v => !v)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    color: hasActiveFilters ? 'var(--accent)' : 'var(--text-muted)',
                    background: hasActiveFilters ? 'var(--accent-dim)' : 'transparent',
                    border: hasActiveFilters ? '1px solid var(--accent-border)' : '1px solid transparent',
                    borderRadius: '8px',
                    padding: '5px 10px',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    fontFamily: 'var(--font-geist-sans)',
                  }}
                  onMouseEnter={(e) => { if (!hasActiveFilters) e.currentTarget.style.color = 'var(--text-secondary)' }}
                  onMouseLeave={(e) => { if (!hasActiveFilters) e.currentTarget.style.color = 'var(--text-muted)' }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
                  </svg>
                  Filters{hasActiveFilters ? ` (${Object.values(filters).filter(Boolean).length})` : ''}
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    ↵ to send
                  </span>
                  <button
                    type="submit"
                    disabled={loading}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '7px 16px',
                      fontSize: '13px',
                      fontWeight: 600,
                      background: loading ? 'var(--accent-dim)' : 'var(--accent)',
                      color: loading ? 'var(--accent)' : '#0d1117',
                      border: loading ? '1px solid var(--accent-border)' : '1px solid transparent',
                      borderRadius: '10px',
                      cursor: loading ? 'not-allowed' : 'pointer',
                      transition: 'all 0.15s',
                      fontFamily: 'var(--font-geist-sans)',
                    }}
                  >
                    {loading ? (
                      <>
                        <span style={{
                          display: 'inline-block',
                          width: '10px',
                          height: '10px',
                          border: '2px solid var(--accent)',
                          borderTopColor: 'transparent',
                          borderRadius: '50%',
                          animation: 'spin 0.7s linear infinite',
                        }} />
                        Querying
                      </>
                    ) : (
                      <>
                        Query
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="5" y1="12" x2="19" y2="12"/>
                          <polyline points="12 5 19 12 12 19"/>
                        </svg>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Filters dropdown */}
            {showFilters && (
              <div style={{
                marginTop: '8px',
                background: 'rgba(22,27,34,0.92)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                border: '1px solid var(--border)',
                borderRadius: '14px',
                padding: '16px',
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '10px',
                boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
              }}>
                {(['genre', 'platform', 'stage', 'geo'] as const).map(key => {
                  const opts = key === 'genre' ? GENRES : key === 'platform' ? PLATFORMS : key === 'stage' ? STAGES : GEOS
                  const label = key.charAt(0).toUpperCase() + key.slice(1)
                  return (
                    <div key={key}>
                      <label style={{ display: 'block', fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '6px' }}>
                        {label}
                      </label>
                      <select
                        value={filters[key]}
                        onChange={(e) => setFilters(f => ({ ...f, [key]: e.target.value }))}
                        style={{
                          width: '100%',
                          fontSize: '13px',
                          padding: '8px 28px 8px 10px',
                          background: 'var(--bg-elevated)',
                          border: '1px solid var(--border)',
                          borderRadius: '8px',
                          color: 'var(--text-primary)',
                          outline: 'none',
                          cursor: 'pointer',
                          appearance: 'none',
                          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%238b949e' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`,
                          backgroundRepeat: 'no-repeat',
                          backgroundPosition: 'right 8px center',
                        }}
                      >
                        <option value="">All {label}s</option>
                        {opts.map((o: string) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </div>
                  )
                })}
              </div>
            )}
          </form>

          {/* Nav cards — only show when no result */}
          {!result && !loading && (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '10px',
              marginTop: '16px',
            }}>
              {NAV_CARDS.map(({ href, label, description, icon }) => (
                <Link key={href} href={href} style={{ textDecoration: 'none' }}>
                  <div
                    style={{
                      background: 'rgba(22,27,34,0.72)',
                      backdropFilter: 'blur(12px)',
                      WebkitBackdropFilter: 'blur(12px)',
                      border: '1px solid var(--border)',
                      borderRadius: '12px',
                      padding: '14px 16px',
                      cursor: 'pointer',
                      transition: 'all 0.18s',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '12px',
                    }}
                    onMouseEnter={(e) => {
                      const el = e.currentTarget
                      el.style.borderColor = 'var(--accent-border)'
                      el.style.background = 'rgba(22,27,34,0.9)'
                      el.style.boxShadow = '0 0 20px rgba(0,229,160,0.07)'
                    }}
                    onMouseLeave={(e) => {
                      const el = e.currentTarget
                      el.style.borderColor = 'var(--border)'
                      el.style.background = 'rgba(22,27,34,0.72)'
                      el.style.boxShadow = 'none'
                    }}
                  >
                    <div style={{
                      color: 'var(--accent)',
                      marginTop: '1px',
                      flexShrink: 0,
                      opacity: 0.8,
                    }}>
                      {icon}
                    </div>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
                        {label}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        {description}
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Error */}
          {error && (
            <div style={{
              marginTop: '16px',
              padding: '14px 16px',
              background: 'rgba(248,81,73,0.08)',
              border: '1px solid rgba(248,81,73,0.22)',
              borderRadius: '12px',
              fontSize: '13px',
              color: 'var(--red)',
            }}>
              {error}
            </div>
          )}

          {/* Results */}
          {result && (
            <div ref={resultsRef} style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>

              {/* Summary bar */}
              <div style={{
                background: 'rgba(22,27,34,0.88)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                border: '1px solid var(--border)',
                borderRadius: '14px',
                padding: '16px 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
              }}>
                <div>
                  <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 2px' }}>Results</p>
                  {result.explanation && (
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0 }}>{result.explanation}</p>
                  )}
                </div>
                <span style={{
                  fontSize: '12px', fontWeight: 600, color: 'var(--accent)',
                  background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
                  padding: '4px 12px', borderRadius: '20px', whiteSpace: 'nowrap', flexShrink: 0,
                }}>
                  {result.count} records
                </span>
              </div>

              {/* Stats grid */}
              {statsEntries.length === 0 ? (
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', textAlign: 'center', padding: '32px 0' }}>
                  No data available for this query.
                </p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px' }}>
                  {statsEntries.map(([key, stat]) => (
                    <div key={key} style={{
                      background: 'rgba(22,27,34,0.88)',
                      backdropFilter: 'blur(12px)',
                      WebkitBackdropFilter: 'blur(12px)',
                      border: '1px solid var(--border)',
                      borderRadius: '14px',
                      padding: '16px 18px',
                      boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                        <p style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
                          {METRIC_LABELS[key] ?? key}
                        </p>
                        <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>n={stat.count}</span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
                        <div style={{ textAlign: 'center', padding: '9px 4px', background: 'rgba(88,166,255,0.08)', border: '1px solid rgba(88,166,255,0.18)', borderRadius: '8px', overflow: 'hidden', minWidth: 0 }}>
                          <div style={{ fontSize: '10px', color: '#58a6ff', fontWeight: 600, marginBottom: '4px' }}>P25</div>
                          <div style={{ fontSize: '12px', fontWeight: 700, color: '#58a6ff', fontFamily: 'var(--font-geist-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fmt(key, stat.p25)}</div>
                        </div>
                        <div style={{ textAlign: 'center', padding: '9px 4px', background: 'var(--accent-dim)', border: '1px solid var(--accent-border)', borderRadius: '8px', overflow: 'hidden', minWidth: 0 }}>
                          <div style={{ fontSize: '10px', color: 'var(--accent)', fontWeight: 600, marginBottom: '4px' }}>MED</div>
                          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--accent)', fontFamily: 'var(--font-geist-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fmt(key, stat.median)}</div>
                        </div>
                        <div style={{ textAlign: 'center', padding: '9px 4px', background: 'rgba(63,185,80,0.08)', border: '1px solid rgba(63,185,80,0.18)', borderRadius: '8px', overflow: 'hidden', minWidth: 0 }}>
                          <div style={{ fontSize: '10px', color: '#3fb950', fontWeight: 600, marginBottom: '4px' }}>P75</div>
                          <div style={{ fontSize: '12px', fontWeight: 700, color: '#3fb950', fontFamily: 'var(--font-geist-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fmt(key, stat.p75)}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Anonymized records */}
              {result.records.length > 0 && (
                <div style={{
                  background: 'rgba(22,27,34,0.88)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  border: '1px solid var(--border)',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  boxShadow: '0 4px 24px rgba(0,0,0,0.3)',
                }}>
                  <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--border)' }}>
                    <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', margin: 0 }}>
                      Underlying Records <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(anonymized)</span>
                    </p>
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                      <colgroup>
                        <col style={{ width: '110px' }} />
                        <col style={{ width: '100px' }} />
                        <col style={{ width: '90px' }} />
                        {statsEntries.slice(0, 5).map(([k]) => <col key={k} />)}
                      </colgroup>
                      <thead>
                        <tr>
                          {['ID', 'Genre', 'Platform', ...statsEntries.slice(0, 5).map(([k]) => METRIC_LABELS[k] ?? k)].map((h, i) => (
                            <th key={i} style={{
                              padding: '10px 14px', fontSize: '11px', fontWeight: 600,
                              color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px',
                              textAlign: i >= 3 ? 'right' : 'left',
                              borderBottom: '1px solid var(--border)',
                              background: 'rgba(22,27,34,0.5)',
                              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                            }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {result.records.map((r, i) => (
                          <tr
                            key={i}
                            style={{ transition: 'background 0.1s' }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                            onMouseLeave={(e) => (e.currentTarget.style.background = '')}
                          >
                            <td style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{String(r.companyName)}</td>
                            <td style={{ padding: '10px 14px', fontSize: '13px', color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-subtle)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{String(r.genre ?? '—')}</td>
                            <td style={{ padding: '10px 14px', fontSize: '13px', color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-subtle)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{String(r.platform ?? '—')}</td>
                            {statsEntries.slice(0, 5).map(([key]) => (
                              <td key={key} style={{
                                padding: '10px 14px', fontSize: '12px', textAlign: 'right',
                                fontFamily: 'var(--font-geist-mono)', color: 'var(--text-primary)',
                                borderBottom: '1px solid var(--border-subtle)',
                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                              }}>
                                {r[key] != null ? fmt(key, r[key] as number) : '—'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* New query button */}
              <div style={{ textAlign: 'center', paddingTop: '8px' }}>
                <button
                  onClick={() => { setResult(null); setError(''); setNlQuery(''); textareaRef.current?.focus() }}
                  style={{
                    fontSize: '13px', color: 'var(--text-muted)', background: 'none',
                    border: '1px solid var(--border)', borderRadius: '10px',
                    padding: '8px 18px', cursor: 'pointer', transition: 'all 0.15s',
                    fontFamily: 'var(--font-geist-sans)',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.borderColor = 'var(--text-muted)' }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.borderColor = 'var(--border)' }}
                >
                  New query
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </>
  )
}
