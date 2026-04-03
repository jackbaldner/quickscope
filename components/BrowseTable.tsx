'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import type { MetricRecord } from '@/app/generated/prisma/client'
import { GENRES, PLATFORMS, STAGES } from '@/lib/constants'

const PCT = (v: number | null | undefined) => v != null ? `${v.toFixed(1)}%` : '—'
const USD = (v: number | null | undefined) => v != null ? `$${v.toFixed(2)}` : '—'

const NUMERIC_FIELDS = new Set([
  'd1Retention', 'd3Retention', 'd7Retention', 'd14Retention', 'd30Retention',
  'd60Retention', 'd90Retention', 'd7Roas', 'd14Roas', 'd30Roas', 'd60Roas',
  'd90Roas', 'cpi', 'ltv', 'uaSpend', 'revenue', 'arpu',
])

const SELECT_OPTIONS: Record<string, readonly string[]> = {
  genre: GENRES,
  platform: PLATFORMS,
  stage: STAGES,
}

interface EditState {
  id: string
  field: string
  value: string
}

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
  const [editing, setEditing] = useState<EditState | null>(null)
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null)
  const isSavingRef = useRef(false)
  const inputRef = useRef<HTMLInputElement | HTMLSelectElement | null>(null)

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus()
      if (inputRef.current instanceof HTMLInputElement) {
        inputRef.current.select()
      }
    }
  }, [editing?.id, editing?.field])

  function showToast(msg: string, ok: boolean) {
    setToast({ msg, ok })
    setTimeout(() => setToast(null), 2500)
  }

  function startEdit(id: string, field: string, rawValue: unknown) {
    if (isSavingRef.current) return
    const value = rawValue == null ? '' : String(rawValue)
    setEditing({ id, field, value })
  }

  async function saveEdit() {
    if (!editing || isSavingRef.current) return
    isSavingRef.current = true

    let parsed: string | number | null = editing.value === '' ? null : editing.value
    if (NUMERIC_FIELDS.has(editing.field) && parsed !== null) {
      const n = parseFloat(String(parsed))
      if (isNaN(n)) {
        showToast('Invalid number', false)
        isSavingRef.current = false
        setEditing(null)
        return
      }
      parsed = n
    }

    const { id, field } = editing
    setEditing(null)

    try {
      const res = await fetch(`/api/metrics?id=${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: parsed }),
      })
      if (!res.ok) throw new Error('Server error')
      const data = await res.json()
      setRecords(prev => prev.map(r => r.id === id ? { ...r, ...data.record } : r))
      showToast('Saved', true)
    } catch {
      showToast('Save failed', false)
    } finally {
      isSavingRef.current = false
    }
  }

  function cancelEdit() {
    if (isSavingRef.current) return
    setEditing(null)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') { e.preventDefault(); saveEdit() }
    if (e.key === 'Escape') cancelEdit()
  }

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

  const EDIT_INPUT: React.CSSProperties = {
    background: 'var(--bg-elevated)',
    border: '1px solid var(--accent)',
    borderRadius: '4px',
    color: 'var(--text-primary)',
    fontSize: '12px',
    padding: '3px 7px',
    outline: 'none',
    width: '100%',
    minWidth: '70px',
    fontFamily: 'inherit',
    boxSizing: 'border-box',
  }

  function cell(
    r: MetricRecord,
    field: string,
    display: React.ReactNode,
    rawValue: unknown,
    style: React.CSSProperties,
    align?: 'right'
  ) {
    const isEditing = editing?.id === r.id && editing?.field === field
    const isSelect = field in SELECT_OPTIONS

    if (isEditing) {
      const opts = SELECT_OPTIONS[field] ?? []
      return (
        <td key={field} style={{ ...style, padding: '5px 8px', background: 'rgba(88,166,255,0.08)' }}>
          {isSelect ? (
            <select
              ref={(el) => { inputRef.current = el }}
              value={editing.value}
              onChange={e => setEditing({ ...editing, value: e.target.value })}
              onBlur={saveEdit}
              onKeyDown={onKeyDown}
              style={{ ...EDIT_INPUT, cursor: 'pointer', paddingRight: '4px' }}
            >
              <option value="">—</option>
              {opts.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          ) : (
            <input
              ref={(el) => { inputRef.current = el }}
              type={NUMERIC_FIELDS.has(field) ? 'number' : 'text'}
              value={editing.value}
              onChange={e => setEditing({ ...editing, value: e.target.value })}
              onBlur={saveEdit}
              onKeyDown={onKeyDown}
              step={NUMERIC_FIELDS.has(field) ? 'any' : undefined}
              style={{
                ...EDIT_INPUT,
                textAlign: align ?? 'left',
                fontFamily: NUMERIC_FIELDS.has(field) ? 'var(--font-geist-mono)' : 'inherit',
              }}
            />
          )}
        </td>
      )
    }

    return (
      <td
        key={field}
        className="editable-cell"
        style={{ ...style, position: 'relative' }}
        onClick={() => startEdit(r.id, field, rawValue)}
        title="Click to edit"
      >
        {display}
        <span className="edit-hint" style={{
          opacity: 0,
          position: 'absolute',
          right: 4,
          top: '50%',
          transform: 'translateY(-50%)',
          fontSize: '9px',
          color: 'var(--text-muted)',
          transition: 'opacity 0.1s',
          pointerEvents: 'none',
          lineHeight: 1,
        }}>✏</span>
      </td>
    )
  }

  return (
    <div style={{ position: 'relative' }}>
      <style>{`
        .editable-cell { cursor: pointer; }
        .editable-cell:hover { background: rgba(88, 166, 255, 0.05) !important; }
        .editable-cell:hover .edit-hint { opacity: 1 !important; }
        @keyframes toastIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>

      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          zIndex: 1000,
          background: toast.ok ? 'rgba(63,185,80,0.15)' : 'rgba(248,81,73,0.15)',
          border: `1px solid ${toast.ok ? 'rgba(63,185,80,0.4)' : 'rgba(248,81,73,0.4)'}`,
          color: toast.ok ? '#3fb950' : '#f85149',
          borderRadius: '8px',
          padding: '10px 16px',
          fontSize: '13px',
          fontWeight: 500,
          boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
          animation: 'toastIn 0.15s ease',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
        }}>
          {toast.ok ? '✓' : '✕'} {toast.msg}
        </div>
      )}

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
                  onMouseEnter={(e) => { if (!e.currentTarget.querySelector(':focus')) e.currentTarget.style.background = 'var(--bg-hover)' }}
                  onMouseLeave={(e) => (e.currentTarget.style.background = '')}
                >
                  {cell(r, 'companyName',
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', display: 'block' }}>
                      {r.companyName ?? <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>unnamed</span>}
                    </span>,
                    r.companyName,
                    { ...TD, color: 'var(--text-primary)', fontWeight: 500, maxWidth: '160px' }
                  )}
                  {cell(r, 'genre',
                    <>
                      {r.genre}
                      {r.subgenre && <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}> /{r.subgenre}</span>}
                    </>,
                    r.genre,
                    TD
                  )}
                  {cell(r, 'platform', r.platform ?? '—', r.platform, TD)}
                  {cell(r, 'stage',
                    r.stage ? stageChip(r.stage) : <span style={{ color: 'var(--text-muted)' }}>—</span>,
                    r.stage,
                    TD
                  )}
                  {cell(r, 'd1Retention', PCT(r.d1Retention), r.d1Retention, MONO, 'right')}
                  {cell(r, 'd7Retention', PCT(r.d7Retention), r.d7Retention, MONO, 'right')}
                  {cell(r, 'd30Retention', PCT(r.d30Retention), r.d30Retention, MONO, 'right')}
                  {cell(r, 'd7Roas', PCT(r.d7Roas), r.d7Roas, MONO, 'right')}
                  {cell(r, 'd30Roas', PCT(r.d30Roas), r.d30Roas, MONO, 'right')}
                  {cell(r, 'cpi', USD(r.cpi), r.cpi, MONO, 'right')}
                  {cell(r, 'ltv', USD(r.ltv), r.ltv, MONO, 'right')}
                  {cell(r, 'uaSpend',
                    r.uaSpend != null ? `$${(r.uaSpend / 1000).toFixed(0)}K` : '—',
                    r.uaSpend,
                    MONO,
                    'right'
                  )}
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
