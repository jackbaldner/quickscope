'use client'

import { useState, useCallback } from 'react'
import type { MetricRecord } from '@/app/generated/prisma/client'
import { GENRES, PLATFORMS, STAGES } from '@/lib/constants'

const PCT = (v: number | null | undefined) => v != null ? `${(v * 100).toFixed(1)}%` : '—'
const USD = (v: number | null | undefined) => v != null ? `$${v.toFixed(2)}` : '—'

interface Props {
  initialRecords: MetricRecord[]
}

const SELECT_STYLE: React.CSSProperties = {
  fontSize: '13px',
  padding: '7px 32px 7px 12px',
  background: 'var(--bg-surface)',
  border: '1px solid var(--border)',
  borderRadius: '8px',
  color: 'var(--text-primary)',
  outline: 'none',
  cursor: 'pointer',
  appearance: 'none',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%238b949e' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 10px center',
}

function stageChip(stage: string) {
  const styles: Record<string, React.CSSProperties> = {
    'Soft Launch': { background: 'rgba(227,179,65,0.12)', color: '#e3b341', border: '1px solid rgba(227,179,65,0.25)' },
    'Global Launch': { background: 'rgba(88,166,255,0.12)', color: '#58a6ff', border: '1px solid rgba(88,166,255,0.25)' },
    'Mature': { background: 'rgba(63,185,80,0.12)', color: '#3fb950', border: '1px solid rgba(63,185,80,0.25)' },
  }
  const s = styles[stage] ?? { background: 'var(--bg-elevated)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }
  return (
    <span style={{ ...s, fontSize: '11px', fontWeight: 500, padding: '2px 8px', borderRadius: '20px', whiteSpace: 'nowrap' }}>
      {stage}
    </span>
  )
}

export default function BrowseTable({ initialRecords }: Props) {
  const [records, setRecords] = useState<MetricRecord[]>(initialRecords)
  const [filters, setFilters] = useState({ genre: '', platform: '', stage: '' })
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)

  const fetchRecords = useCallback(async (f: typeof filters) => {
    setLoading(true)
    const params = new URLSearchParams()
    if (f.genre) params.set('genre', f.genre)
    if (f.platform) params.set('platform', f.platform)
    if (f.stage) params.set('stage', f.stage)
    const res = await fetch(`/api/metrics?${params}`)
    const data = await res.json()
    setRecords(data.records ?? [])
    setLoading(false)
  }, [])

  function handleFilter(key: keyof typeof filters, value: string) {
    const next = { ...filters, [key]: value }
    setFilters(next)
    fetchRecords(next)
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this record?')) return
    setDeleting(id)
    await fetch(`/api/metrics?id=${id}`, { method: 'DELETE' })
    setRecords((prev) => prev.filter((r) => r.id !== id))
    setDeleting(null)
  }

  const TH: React.CSSProperties = {
    padding: '10px 14px',
    fontSize: '11px',
    fontWeight: 600,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.6px',
    textAlign: 'left',
    whiteSpace: 'nowrap',
    borderBottom: '1px solid var(--border)',
    background: 'var(--bg-surface)',
  }

  const TD: React.CSSProperties = {
    padding: '11px 14px',
    fontSize: '13px',
    color: 'var(--text-secondary)',
    borderBottom: '1px solid var(--border-subtle)',
    whiteSpace: 'nowrap',
  }

  const MONO: React.CSSProperties = {
    ...TD,
    fontFamily: 'var(--font-geist-mono)',
    fontSize: '12px',
    textAlign: 'right',
    color: 'var(--text-primary)',
  }

  return (
    <div>
      {/* Filters */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={filters.genre} onChange={(e) => handleFilter('genre', e.target.value)} style={SELECT_STYLE}>
          <option value="">All Genres</option>
          {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <select value={filters.platform} onChange={(e) => handleFilter('platform', e.target.value)} style={SELECT_STYLE}>
          <option value="">All Platforms</option>
          {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select value={filters.stage} onChange={(e) => handleFilter('stage', e.target.value)} style={SELECT_STYLE}>
          <option value="">All Stages</option>
          {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {loading && (
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Loading...</span>
        )}
        <span style={{ marginLeft: 'auto', fontSize: '12px', color: 'var(--text-muted)' }}>
          {records.length} records
        </span>
      </div>

      {/* Table */}
      <div style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        borderRadius: '12px',
        overflow: 'hidden',
        boxShadow: '0 4px 24px rgba(0,0,0,0.3)',
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Company', 'Genre', 'Platform', 'Stage', 'D1', 'D7', 'D30', 'D7 ROAS', 'D30 ROAS', 'CPI', 'LTV', 'UA Spend', 'Source', ''].map((h, i) => (
                  <th key={i} style={{ ...TH, textAlign: i >= 4 && i <= 11 ? 'right' : 'left' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {records.length === 0 && (
                <tr>
                  <td colSpan={14} style={{ ...TD, textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
                    No records found.{' '}
                    <a href="/ingest" style={{ color: 'var(--accent)', textDecoration: 'none' }}>
                      Ingest some data →
                    </a>
                  </td>
                </tr>
              )}
              {records.map((r) => (
                <tr
                  key={r.id}
                  style={{ transition: 'background 0.1s' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = '')}
                >
                  <td style={{ ...TD, color: 'var(--text-primary)', fontWeight: 500, maxWidth: '160px' }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', display: 'block' }}>
                      {r.companyName ?? <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>unnamed</span>}
                    </span>
                  </td>
                  <td style={TD}>
                    {r.genre}
                    {r.subgenre && <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}> /{r.subgenre}</span>}
                  </td>
                  <td style={TD}>{r.platform ?? '—'}</td>
                  <td style={{ ...TD }}>{r.stage ? stageChip(r.stage) : <span style={{ color: 'var(--text-muted)' }}>—</span>}</td>
                  <td style={MONO}>{PCT(r.d1Retention)}</td>
                  <td style={MONO}>{PCT(r.d7Retention)}</td>
                  <td style={MONO}>{PCT(r.d30Retention)}</td>
                  <td style={MONO}>{PCT(r.d7Roas)}</td>
                  <td style={MONO}>{PCT(r.d30Roas)}</td>
                  <td style={MONO}>{USD(r.cpi)}</td>
                  <td style={MONO}>{USD(r.ltv)}</td>
                  <td style={MONO}>
                    {r.uaSpend != null ? `$${(r.uaSpend / 1000).toFixed(0)}K` : '—'}
                  </td>
                  <td style={{ ...TD, fontSize: '11px', color: 'var(--text-muted)' }}>{r.sourceType ?? '—'}</td>
                  <td style={{ ...TD, padding: '11px 10px' }}>
                    <button
                      onClick={() => handleDelete(r.id)}
                      disabled={deleting === r.id}
                      style={{
                        background: 'none', border: 'none', cursor: 'pointer',
                        color: 'var(--text-muted)', fontSize: '13px', padding: '2px 6px',
                        borderRadius: '4px', transition: 'color 0.15s',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--red)')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
