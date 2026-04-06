'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import type { MetricRecord } from '@/app/generated/prisma/client'
import { GENRES, SUBGENRES, PLATFORMS, STAGES, GEOS } from '@/lib/constants'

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

const INPUT_STYLE: React.CSSProperties = {
  width: '100%', padding: '8px 12px', fontSize: '13px',
  background: 'var(--bg-elevated)', border: '1px solid var(--border)',
  borderRadius: '8px', color: 'var(--text-primary)', outline: 'none',
  transition: 'border-color 0.15s', boxSizing: 'border-box',
}

const MODAL_SELECT_STYLE: React.CSSProperties = {
  ...INPUT_STYLE, cursor: 'pointer', appearance: 'none',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%238b949e' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center', paddingRight: '32px',
}

const LABEL_STYLE: React.CSSProperties = {
  display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)',
  marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px',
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

const MODAL_METRIC_FIELDS = [
  { key: 'd1Retention', label: 'D1 Retention', hint: '0–100' },
  { key: 'd3Retention', label: 'D3 Retention', hint: '0–100' },
  { key: 'd7Retention', label: 'D7 Retention', hint: '0–100' },
  { key: 'd14Retention', label: 'D14 Retention', hint: '0–100' },
  { key: 'd30Retention', label: 'D30 Retention', hint: '0–100' },
  { key: 'd60Retention', label: 'D60 Retention', hint: '0–100' },
  { key: 'd90Retention', label: 'D90 Retention', hint: '0–100' },
  { key: 'd7Roas', label: 'D7 ROAS', hint: '0–200+' },
  { key: 'd14Roas', label: 'D14 ROAS', hint: '0–200+' },
  { key: 'd30Roas', label: 'D30 ROAS', hint: '0–200+' },
  { key: 'd60Roas', label: 'D60 ROAS', hint: '0–200+' },
  { key: 'd90Roas', label: 'D90 ROAS', hint: '0–200+' },
  { key: 'd180Roas', label: 'D180 ROAS', hint: '0–200+' },
  { key: 'd365Roas', label: 'D365 ROAS', hint: '0–200+' },
  { key: 'cpi', label: 'CPI ($)', hint: 'Cost per install' },
  { key: 'ltv', label: 'LTV ($)', hint: 'Lifetime value' },
  { key: 'dau', label: 'DAU', hint: 'Daily active users' },
  { key: 'mau', label: 'MAU', hint: 'Monthly active users' },
  { key: 'uaSpend', label: 'UA Spend ($/mo)', hint: 'Monthly UA spend' },
  { key: 'revenue', label: 'Revenue ($/mo)', hint: 'Monthly revenue' },
  { key: 'arpu', label: 'ARPU ($)', hint: 'Avg revenue per user' },
]

export default function BrowseTable({ initialRecords }: Props) {
  const [records, setRecords] = useState<MetricRecord[]>(initialRecords)
  const [filters, setFilters] = useState({ genre: '', subgenre: '', platform: '', stage: '' })
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [editing, setEditing] = useState<EditState | null>(null)
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null)
  const [sortKey, setSortKey] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [editModal, setEditModal] = useState<MetricRecord | null>(null)
  const [editForm, setEditForm] = useState<Record<string, string>>({})
  const [savingModal, setSavingModal] = useState(false)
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
    if (f.subgenre) params.set('subgenre', f.subgenre)
    if (f.platform) params.set('platform', f.platform)
    if (f.stage) params.set('stage', f.stage)
    const res = await fetch(`/api/metrics?${params}`)
    const data = await res.json()
    setRecords(data.records ?? [])
    setLoading(false)
  }, [])

  function handleFilter(key: keyof typeof filters, value: string) {
    let next = { ...filters, [key]: value }
    // Reset subgenre when genre changes
    if (key === 'genre') next = { ...next, subgenre: '' }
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

  function openEditModal(r: MetricRecord) {
    const form: Record<string, string> = {}
    for (const [k, v] of Object.entries(r)) {
      if (v != null && v !== '') {
        if (v instanceof Date) {
          form[k] = v.toISOString().split('T')[0]
        } else {
          form[k] = String(v)
        }
      }
    }
    setEditForm(form)
    setEditModal(r)
  }

  async function handleModalSave() {
    if (!editModal || savingModal) return
    setSavingModal(true)

    const body: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(editForm)) {
      if (k === 'id' || k === 'createdAt' || k === 'updatedAt') continue
      if (v === '') {
        body[k] = null
      } else if (NUMERIC_FIELDS.has(k)) {
        const n = parseFloat(v)
        body[k] = isNaN(n) ? null : n
      } else {
        body[k] = v
      }
    }

    try {
      const res = await fetch(`/api/metrics?id=${editModal.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error('Server error')
      const data = await res.json()
      setRecords(prev => prev.map(r => r.id === editModal.id ? { ...r, ...data.record } : r))
      showToast('Saved', true)
      setEditModal(null)
    } catch {
      showToast('Save failed', false)
    } finally {
      setSavingModal(false)
    }
  }

  function handleSort(key: string) {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  const sortedRecords = sortKey
    ? [...records].sort((a, b) => {
        const av = (a as Record<string, unknown>)[sortKey]
        const bv = (b as Record<string, unknown>)[sortKey]
        if (av == null && bv == null) return 0
        if (av == null) return 1
        if (bv == null) return -1
        if (typeof av === 'number' && typeof bv === 'number') {
          return sortDir === 'asc' ? av - bv : bv - av
        }
        const as = String(av).toLowerCase()
        const bs = String(bv).toLowerCase()
        return sortDir === 'asc' ? as.localeCompare(bs) : bs.localeCompare(as)
      })
    : records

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
    userSelect: 'none',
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

  const subgenreOptions = SUBGENRES[filters.genre] ?? []
  const editModalSubgenreOptions = SUBGENRES[editForm.genre ?? ''] ?? []

  const COLUMNS: { key: string; label: string; numeric?: boolean }[] = [
    { key: 'gameName', label: 'Game' },
    { key: 'companyName', label: 'Company' },
    { key: 'genre', label: 'Genre' },
    { key: 'platform', label: 'Platform' },
    { key: 'stage', label: 'Stage' },
    { key: 'd1Retention', label: 'D1', numeric: true },
    { key: 'd7Retention', label: 'D7', numeric: true },
    { key: 'd14Retention', label: 'D14', numeric: true },
    { key: 'd30Retention', label: 'D30', numeric: true },
    { key: 'd60Retention', label: 'D60', numeric: true },
    { key: 'd90Retention', label: 'D90', numeric: true },
    { key: 'd7Roas', label: 'D7 ROAS', numeric: true },
    { key: 'd30Roas', label: 'D30 ROAS', numeric: true },
    { key: 'cpi', label: 'CPI', numeric: true },
    { key: 'ltv', label: 'LTV', numeric: true },
    { key: 'uaSpend', label: 'UA Spend', numeric: true },
    { key: 'sourceType', label: 'Source' },
  ]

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

  function sortIcon(key: string) {
    if (sortKey !== key) return <span style={{ opacity: 0.3, marginLeft: 4 }}>↕</span>
    return <span style={{ marginLeft: 4, color: 'var(--accent)' }}>{sortDir === 'asc' ? '↑' : '↓'}</span>
  }

  return (
    <div style={{ position: 'relative' }}>
      <style>{`
        .editable-cell { cursor: pointer; }
        .editable-cell:hover { background: rgba(88, 166, 255, 0.05) !important; }
        .editable-cell:hover .edit-hint { opacity: 1 !important; }
        .sortable-th { cursor: pointer; }
        .sortable-th:hover { color: var(--text-secondary) !important; background: var(--bg-elevated) !important; }
        @keyframes toastIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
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

      {/* Edit modal */}
      {editModal && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setEditModal(null) }}
          style={{
            position: 'fixed', inset: 0, zIndex: 500,
            background: 'rgba(0,0,0,0.7)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '24px',
            animation: 'fadeIn 0.15s ease',
          }}
        >
          <div style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: '12px',
            width: '100%',
            maxWidth: '720px',
            maxHeight: '90vh',
            overflow: 'auto',
            boxShadow: '0 8px 40px rgba(0,0,0,0.5)',
          }}>
            {/* Modal header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 24px', borderBottom: '1px solid var(--border)' }}>
              <h2 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                Edit Record
              </h2>
              <button
                onClick={() => setEditModal(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '18px', lineHeight: 1, padding: '2px 6px' }}
              >✕</button>
            </div>

            <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {/* Classification */}
              <div>
                <h3 style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: '0 0 14px' }}>
                  Classification
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={LABEL_STYLE}>Company Name</label>
                    <input type="text" value={editForm.companyName ?? ''} onChange={e => setEditForm(p => ({ ...p, companyName: e.target.value }))}
                      placeholder="Studio/company..." style={INPUT_STYLE}
                      onFocus={e => e.target.style.borderColor = 'var(--accent)'} onBlur={e => e.target.style.borderColor = 'var(--border)'} />
                  </div>
                  <div>
                    <label style={LABEL_STYLE}>Game Name</label>
                    <input type="text" value={editForm.gameName ?? ''} onChange={e => setEditForm(p => ({ ...p, gameName: e.target.value }))}
                      placeholder="Specific game title..." style={INPUT_STYLE}
                      onFocus={e => e.target.style.borderColor = 'var(--accent)'} onBlur={e => e.target.style.borderColor = 'var(--border)'} />
                  </div>
                  <div>
                    <label style={LABEL_STYLE}>Genre</label>
                    <select value={editForm.genre ?? ''} onChange={e => setEditForm(p => ({ ...p, genre: e.target.value, subgenre: '' }))} style={MODAL_SELECT_STYLE}
                      onFocus={e => e.target.style.borderColor = 'var(--accent)'} onBlur={e => e.target.style.borderColor = 'var(--border)'}>
                      <option value="">Select genre</option>
                      {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  {editModalSubgenreOptions.length > 0 && (
                    <div>
                      <label style={LABEL_STYLE}>Subgenre</label>
                      <select value={editForm.subgenre ?? ''} onChange={e => setEditForm(p => ({ ...p, subgenre: e.target.value }))} style={MODAL_SELECT_STYLE}
                        onFocus={e => e.target.style.borderColor = 'var(--accent)'} onBlur={e => e.target.style.borderColor = 'var(--border)'}>
                        <option value="">Select subgenre</option>
                        {editModalSubgenreOptions.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  )}
                  <div>
                    <label style={LABEL_STYLE}>Platform</label>
                    <select value={editForm.platform ?? ''} onChange={e => setEditForm(p => ({ ...p, platform: e.target.value }))} style={MODAL_SELECT_STYLE}
                      onFocus={e => e.target.style.borderColor = 'var(--accent)'} onBlur={e => e.target.style.borderColor = 'var(--border)'}>
                      <option value="">Select platform</option>
                      {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={LABEL_STYLE}>Stage</label>
                    <select value={editForm.stage ?? ''} onChange={e => setEditForm(p => ({ ...p, stage: e.target.value }))} style={MODAL_SELECT_STYLE}
                      onFocus={e => e.target.style.borderColor = 'var(--accent)'} onBlur={e => e.target.style.borderColor = 'var(--border)'}>
                      <option value="">Select stage</option>
                      {STAGES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={LABEL_STYLE}>Geo</label>
                    <select value={editForm.geo ?? ''} onChange={e => setEditForm(p => ({ ...p, geo: e.target.value }))} style={MODAL_SELECT_STYLE}
                      onFocus={e => e.target.style.borderColor = 'var(--accent)'} onBlur={e => e.target.style.borderColor = 'var(--border)'}>
                      <option value="">Select geo</option>
                      {GEOS.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={LABEL_STYLE}>Measure Date</label>
                    <input type="date" value={editForm.measureDate ?? ''} onChange={e => setEditForm(p => ({ ...p, measureDate: e.target.value }))} style={INPUT_STYLE}
                      onFocus={e => e.target.style.borderColor = 'var(--accent)'} onBlur={e => e.target.style.borderColor = 'var(--border)'} />
                  </div>
                </div>
              </div>

              {/* Metrics */}
              <div>
                <h3 style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: '0 0 14px' }}>
                  Metrics
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '10px' }}>
                  {MODAL_METRIC_FIELDS.map(({ key, label, hint }) => (
                    <div key={key}>
                      <label style={LABEL_STYLE}>{label}</label>
                      <input type="number" step="any" value={editForm[key] ?? ''} onChange={e => setEditForm(p => ({ ...p, [key]: e.target.value }))}
                        placeholder={hint} style={{ ...INPUT_STYLE, fontFamily: 'var(--font-geist-mono)' }}
                        onFocus={e => e.target.style.borderColor = 'var(--accent)'} onBlur={e => e.target.style.borderColor = 'var(--border)'} />
                    </div>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label style={LABEL_STYLE}>Notes</label>
                <textarea value={editForm.notes ?? ''} onChange={e => setEditForm(p => ({ ...p, notes: e.target.value }))} rows={2}
                  placeholder="Any additional context..."
                  style={{ ...INPUT_STYLE, resize: 'none', lineHeight: '1.5' }}
                  onFocus={e => e.target.style.borderColor = 'var(--accent)'} onBlur={e => e.target.style.borderColor = 'var(--border)'} />
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button onClick={() => setEditModal(null)} style={{ fontSize: '13px', color: 'var(--text-muted)', background: 'none', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px 18px', cursor: 'pointer' }}>
                  Cancel
                </button>
                <button onClick={handleModalSave} disabled={savingModal} style={{
                  padding: '8px 20px', fontSize: '13px', fontWeight: 600,
                  background: savingModal ? 'var(--accent-dim)' : 'var(--accent)',
                  color: savingModal ? 'var(--accent)' : '#0d1117',
                  border: savingModal ? '1px solid var(--accent-border)' : '1px solid transparent',
                  borderRadius: '8px', cursor: savingModal ? 'not-allowed' : 'pointer',
                }}>
                  {savingModal ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={filters.genre} onChange={(e) => handleFilter('genre', e.target.value)} style={SELECT_STYLE}>
          <option value="">All Genres</option>
          {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        {subgenreOptions.length > 0 && (
          <select value={filters.subgenre} onChange={(e) => handleFilter('subgenre', e.target.value)} style={SELECT_STYLE}>
            <option value="">All Subgenres</option>
            {subgenreOptions.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        )}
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
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '1200px' }}>
            <thead>
              <tr>
                {COLUMNS.map(({ key, label, numeric }) => (
                  <th
                    key={key}
                    className="sortable-th"
                    style={{ ...TH, textAlign: numeric ? 'right' : 'left' }}
                    onClick={() => handleSort(key)}
                  >
                    {label}{sortIcon(key)}
                  </th>
                ))}
                {/* Edit + Delete — not sortable */}
                <th style={{ ...TH, width: '80px' }}></th>
              </tr>
            </thead>
            <tbody>
              {sortedRecords.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length + 1} style={{ ...TD, textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
                    No records found.{' '}
                    <a href="/ingest" style={{ color: 'var(--accent)', textDecoration: 'none' }}>
                      Ingest some data →
                    </a>
                  </td>
                </tr>
              )}
              {sortedRecords.map((r) => (
                <tr
                  key={r.id}
                  style={{ transition: 'background 0.1s' }}
                  onMouseEnter={(e) => { if (!e.currentTarget.querySelector(':focus')) e.currentTarget.style.background = 'var(--bg-hover)' }}
                  onMouseLeave={(e) => (e.currentTarget.style.background = '')}
                >
                  {cell(r, 'gameName',
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', display: 'block', maxWidth: '140px' }}>
                      {r.gameName ?? <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>—</span>}
                    </span>,
                    r.gameName,
                    { ...TD, color: 'var(--text-primary)', fontWeight: 500, maxWidth: '140px' }
                  )}
                  {cell(r, 'companyName',
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', display: 'block', maxWidth: '140px' }}>
                      {r.companyName ?? <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>unnamed</span>}
                    </span>,
                    r.companyName,
                    { ...TD, color: 'var(--text-primary)', fontWeight: 500, maxWidth: '140px' }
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
                  {cell(r, 'd14Retention', PCT(r.d14Retention), r.d14Retention, MONO, 'right')}
                  {cell(r, 'd30Retention', PCT(r.d30Retention), r.d30Retention, MONO, 'right')}
                  {cell(r, 'd60Retention', PCT(r.d60Retention), r.d60Retention, MONO, 'right')}
                  {cell(r, 'd90Retention', PCT(r.d90Retention), r.d90Retention, MONO, 'right')}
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
                  <td style={{ ...TD, padding: '8px 10px' }}>
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                      <button
                        onClick={() => openEditModal(r)}
                        style={{
                          background: 'none', border: 'none', cursor: 'pointer',
                          color: 'var(--text-muted)', fontSize: '12px', padding: '2px 6px',
                          borderRadius: '4px', transition: 'color 0.15s',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--accent)')}
                        onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
                        title="Edit all fields"
                      >
                        ✎
                      </button>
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
                        title="Delete record"
                      >
                        ✕
                      </button>
                    </div>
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
