'use client'

import { useState } from 'react'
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

const IS_PCT = new Set(['d1Retention', 'd7Retention', 'd14Retention', 'd30Retention', 'd60Retention', 'd90Retention', 'd7Roas', 'd14Roas', 'd30Roas', 'd60Roas', 'd90Roas', 'd180Roas', 'd365Roas'])
const IS_USD = new Set(['cpi', 'ltv', 'uaSpend', 'revenue', 'arpu'])

function fmt(key: string, v: number) {
  if (IS_PCT.has(key)) return `${(v * 100).toFixed(1)}%`
  if (IS_USD.has(key)) {
    if (v >= 1000) return `$${(v / 1000).toFixed(1)}K`
    return `$${v.toFixed(2)}`
  }
  return v.toLocaleString()
}

const SELECT_STYLE: React.CSSProperties = {
  fontSize: '13px',
  padding: '8px 32px 8px 12px',
  background: 'var(--bg-elevated)',
  border: '1px solid var(--border)',
  borderRadius: '8px',
  color: 'var(--text-primary)',
  outline: 'none',
  cursor: 'pointer',
  appearance: 'none',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%238b949e' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 10px center',
  width: '100%',
}

const INPUT_STYLE: React.CSSProperties = {
  width: '100%',
  padding: '9px 14px',
  fontSize: '13px',
  background: 'var(--bg-elevated)',
  border: '1px solid var(--border)',
  borderRadius: '8px',
  color: 'var(--text-primary)',
  outline: 'none',
  transition: 'border-color 0.15s',
}

const CARD: React.CSSProperties = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border)',
  borderRadius: '12px',
  overflow: 'hidden',
  boxShadow: '0 4px 24px rgba(0,0,0,0.3)',
}

export default function QueryPanel() {
  const [nlQuery, setNlQuery] = useState('')
  const [filters, setFilters] = useState({ genre: '', platform: '', stage: '', geo: '' })
  const [result, setResult] = useState<QueryResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function runQuery(e: React.FormEvent) {
    e.preventDefault()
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

  const statsEntries = result
    ? Object.entries(result.stats).filter(([, v]) => v !== null) as [string, StatRow][]
    : []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Query Form */}
      <form onSubmit={runQuery} style={{ ...CARD, padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
            Natural Language Query
          </label>
          <input
            type="text"
            value={nlQuery}
            onChange={(e) => setNlQuery(e.target.value)}
            placeholder='e.g. "show me D7 retention for Merge-2 games spending $200K+ on UA"'
            style={INPUT_STYLE}
            onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')}
            onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}
          />
        </div>

        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '20px' }}>
          <p style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
            Filters
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '10px' }}>
            <select value={filters.genre} onChange={(e) => setFilters((f) => ({ ...f, genre: e.target.value }))} style={SELECT_STYLE}>
              <option value="">All Genres</option>
              {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <select value={filters.platform} onChange={(e) => setFilters((f) => ({ ...f, platform: e.target.value }))} style={SELECT_STYLE}>
              <option value="">All Platforms</option>
              {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select value={filters.stage} onChange={(e) => setFilters((f) => ({ ...f, stage: e.target.value }))} style={SELECT_STYLE}>
              <option value="">All Stages</option>
              {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={filters.geo} onChange={(e) => setFilters((f) => ({ ...f, geo: e.target.value }))} style={SELECT_STYLE}>
              <option value="">All Geos</option>
              {GEOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="submit"
            disabled={loading}
            style={{
              padding: '9px 20px',
              fontSize: '13px',
              fontWeight: 600,
              background: loading ? 'var(--accent-dim)' : 'var(--accent)',
              color: loading ? 'var(--accent)' : '#0d1117',
              border: loading ? '1px solid var(--accent-border)' : '1px solid transparent',
              borderRadius: '8px',
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s',
            }}
          >
            {loading ? 'Querying...' : 'Run Query →'}
          </button>
        </div>
      </form>

      {error && (
        <div style={{ padding: '14px 16px', background: 'rgba(248,81,73,0.1)', border: '1px solid rgba(248,81,73,0.25)', borderRadius: '10px', fontSize: '13px', color: 'var(--red)' }}>
          {error}
        </div>
      )}

      {result && (
        <>
          {/* Result summary */}
          <div style={{ ...CARD, padding: '18px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <div>
              <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 3px' }}>Results</p>
              {result.explanation && (
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0 }}>{result.explanation}</p>
              )}
            </div>
            <span style={{
              fontSize: '12px', fontWeight: 600, color: 'var(--accent)',
              background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
              padding: '4px 12px', borderRadius: '20px', whiteSpace: 'nowrap',
            }}>
              {result.count} records
            </span>
          </div>

          {/* Stats cards */}
          {statsEntries.length === 0 ? (
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0' }}>
              No data available for this query.
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
              {statsEntries.map(([key, stat]) => (
                <div key={key} style={{ ...CARD, padding: '18px 20px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                    <p style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
                      {METRIC_LABELS[key] ?? key}
                    </p>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>n={stat.count}</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                    <div style={{ textAlign: 'center', padding: '10px 8px', background: 'rgba(88,166,255,0.08)', border: '1px solid rgba(88,166,255,0.2)', borderRadius: '8px' }}>
                      <div style={{ fontSize: '10px', color: '#58a6ff', fontWeight: 600, marginBottom: '4px' }}>P25</div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: '#58a6ff', fontFamily: 'var(--font-geist-mono)' }}>{fmt(key, stat.p25)}</div>
                    </div>
                    <div style={{ textAlign: 'center', padding: '10px 8px', background: 'var(--accent-dim)', border: '1px solid var(--accent-border)', borderRadius: '8px' }}>
                      <div style={{ fontSize: '10px', color: 'var(--accent)', fontWeight: 600, marginBottom: '4px' }}>MED</div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--accent)', fontFamily: 'var(--font-geist-mono)' }}>{fmt(key, stat.median)}</div>
                    </div>
                    <div style={{ textAlign: 'center', padding: '10px 8px', background: 'rgba(63,185,80,0.08)', border: '1px solid rgba(63,185,80,0.2)', borderRadius: '8px' }}>
                      <div style={{ fontSize: '10px', color: '#3fb950', fontWeight: 600, marginBottom: '4px' }}>P75</div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: '#3fb950', fontFamily: 'var(--font-geist-mono)' }}>{fmt(key, stat.p75)}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Anonymized Records */}
          {result.records.length > 0 && (
            <div style={CARD}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
                <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', margin: 0 }}>
                  Underlying Records <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(anonymized)</span>
                </p>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      {['ID', 'Genre', 'Platform', ...statsEntries.slice(0, 5).map(([k]) => METRIC_LABELS[k] ?? k)].map((h, i) => (
                        <th key={i} style={{
                          padding: '10px 14px', fontSize: '11px', fontWeight: 600,
                          color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px',
                          textAlign: i >= 3 ? 'right' : 'left',
                          borderBottom: '1px solid var(--border)',
                          background: 'var(--bg-surface)',
                          whiteSpace: 'nowrap',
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
                        <td style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>{String(r.companyName)}</td>
                        <td style={{ padding: '10px 14px', fontSize: '13px', color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-subtle)' }}>{String(r.genre ?? '—')}</td>
                        <td style={{ padding: '10px 14px', fontSize: '13px', color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-subtle)' }}>{String(r.platform ?? '—')}</td>
                        {statsEntries.slice(0, 5).map(([key]) => (
                          <td key={key} style={{
                            padding: '10px 14px', fontSize: '12px', textAlign: 'right',
                            fontFamily: 'var(--font-geist-mono)', color: 'var(--text-primary)',
                            borderBottom: '1px solid var(--border-subtle)',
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
        </>
      )}
    </div>
  )
}
