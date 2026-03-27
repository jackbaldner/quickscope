'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { GENRES, SUBGENRES, PLATFORMS, STAGES, GEOS } from '@/lib/constants'

type Tab = 'upload' | 'manual'

const METRIC_FIELDS = [
  { key: 'd1Retention', label: 'D1 Retention', hint: '0–1, e.g. 0.45' },
  { key: 'd7Retention', label: 'D7 Retention', hint: '' },
  { key: 'd14Retention', label: 'D14 Retention', hint: '' },
  { key: 'd30Retention', label: 'D30 Retention', hint: '' },
  { key: 'd60Retention', label: 'D60 Retention', hint: '' },
  { key: 'd90Retention', label: 'D90 Retention', hint: '' },
  { key: 'd7Roas', label: 'D7 ROAS', hint: '0–1, e.g. 0.85' },
  { key: 'd30Roas', label: 'D30 ROAS', hint: '' },
  { key: 'd90Roas', label: 'D90 ROAS', hint: '' },
  { key: 'd180Roas', label: 'D180 ROAS', hint: '' },
  { key: 'd365Roas', label: 'D365 ROAS', hint: '' },
  { key: 'cpi', label: 'CPI ($)', hint: 'Cost per install' },
  { key: 'ltv', label: 'LTV ($)', hint: 'Lifetime value' },
  { key: 'dau', label: 'DAU', hint: 'Daily active users' },
  { key: 'mau', label: 'MAU', hint: 'Monthly active users' },
  { key: 'uaSpend', label: 'UA Spend ($/mo)', hint: 'Monthly UA spend' },
  { key: 'revenue', label: 'Revenue ($/mo)', hint: 'Monthly revenue' },
  { key: 'arpu', label: 'ARPU ($)', hint: 'Avg revenue per user' },
]

const CARD: React.CSSProperties = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border)',
  borderRadius: '12px',
  overflow: 'hidden',
  boxShadow: '0 4px 24px rgba(0,0,0,0.3)',
}

const INPUT_STYLE: React.CSSProperties = {
  width: '100%',
  padding: '8px 12px',
  fontSize: '13px',
  background: 'var(--bg-elevated)',
  border: '1px solid var(--border)',
  borderRadius: '8px',
  color: 'var(--text-primary)',
  outline: 'none',
  transition: 'border-color 0.15s',
}

const SELECT_STYLE: React.CSSProperties = {
  ...INPUT_STYLE,
  cursor: 'pointer',
  appearance: 'none',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%238b949e' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 10px center',
  paddingRight: '32px',
}

const LABEL_STYLE: React.CSSProperties = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 600,
  color: 'var(--text-muted)',
  marginBottom: '6px',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
}

export default function IngestPanel() {
  const [tab, setTab] = useState<Tab>('upload')
  const [uploading, setUploading] = useState(false)
  const [uploadResult, setUploadResult] = useState<{ ok: boolean; message: string; records?: number } | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  const [form, setForm] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  async function handleFileUpload(file: File) {
    setUploading(true)
    setUploadResult(null)

    const fd = new FormData()
    fd.append('file', file)

    const res = await fetch('/api/ingest', { method: 'POST', body: fd })
    const data = await res.json()

    if (res.ok) {
      setUploadResult({ ok: true, message: `Extracted ${data.records?.length ?? 0} records`, records: data.records?.length })
    } else {
      setUploadResult({ ok: false, message: data.error ?? 'Upload failed' })
    }
    setUploading(false)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFileUpload(file)
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)

    const body: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(form)) {
      if (v !== '') body[k] = v
    }

    const res = await fetch('/api/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    if (res.ok) {
      setForm({})
      router.push('/browse')
    }
    setSaving(false)
  }

  function setField(key: string, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const selectedGenre = form.genre ?? ''
  const subgenreOptions = SUBGENRES[selectedGenre] ?? []

  return (
    <div style={CARD}>
      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
        {(['upload', 'manual'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: '14px 24px',
              fontSize: '13px',
              fontWeight: tab === t ? 600 : 400,
              color: tab === t ? 'var(--text-primary)' : 'var(--text-muted)',
              background: 'none',
              border: 'none',
              borderBottom: `2px solid ${tab === t ? 'var(--accent)' : 'transparent'}`,
              marginBottom: '-1px',
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            {t === 'upload' ? 'Upload File' : 'Manual Entry'}
          </button>
        ))}
      </div>

      <div style={{ padding: '28px' }}>
        {tab === 'upload' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
              Upload screenshots, Excel/CSV files, PDFs, or PowerPoint decks. Claude will extract metrics automatically.
            </p>

            <div
              onDrop={handleDrop}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onClick={() => fileRef.current?.click()}
              style={{
                border: `2px dashed ${dragOver ? 'var(--accent)' : 'var(--border)'}`,
                borderRadius: '12px',
                padding: '56px 24px',
                textAlign: 'center',
                cursor: 'pointer',
                transition: 'all 0.15s',
                background: dragOver ? 'var(--accent-dim)' : 'var(--bg-elevated)',
              }}
              onMouseEnter={(e) => { if (!dragOver) (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--text-muted)' }}
              onMouseLeave={(e) => { if (!dragOver) (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border)' }}
            >
              <div style={{ fontSize: '40px', marginBottom: '12px' }}>📂</div>
              <p style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)', margin: '0 0 6px' }}>
                Drop a file here or click to browse
              </p>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>
                PNG, JPG, XLSX, CSV, PDF, PPTX — max 20MB
              </p>
              <input
                ref={fileRef}
                type="file"
                style={{ display: 'none' }}
                accept=".png,.jpg,.jpeg,.gif,.webp,.xlsx,.csv,.pdf,.pptx"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) handleFileUpload(file)
                }}
              />
            </div>

            {uploading && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 16px', background: 'rgba(88,166,255,0.08)', border: '1px solid rgba(88,166,255,0.2)', borderRadius: '10px' }}>
                <span style={{ fontSize: '16px' }}>⟳</span>
                <p style={{ fontSize: '13px', color: '#58a6ff', margin: 0 }}>Claude is extracting metrics...</p>
              </div>
            )}

            {uploadResult && (
              <div style={{
                padding: '14px 16px', borderRadius: '10px', fontSize: '13px',
                background: uploadResult.ok ? 'rgba(63,185,80,0.08)' : 'rgba(248,81,73,0.08)',
                border: `1px solid ${uploadResult.ok ? 'rgba(63,185,80,0.2)' : 'rgba(248,81,73,0.2)'}`,
                color: uploadResult.ok ? 'var(--green)' : 'var(--red)',
              }}>
                <p style={{ fontWeight: 500, margin: '0 0 4px' }}>{uploadResult.message}</p>
                {uploadResult.ok && (
                  <a href="/browse" style={{ fontSize: '12px', color: 'var(--accent)', textDecoration: 'none' }}>
                    View in database →
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {tab === 'manual' && (
          <form onSubmit={handleManualSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
            <div>
              <h3 style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: '0 0 16px' }}>
                Classification
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '14px' }}>
                <div>
                  <label style={LABEL_STYLE}>Company Name</label>
                  <input type="text" value={form.companyName ?? ''} onChange={(e) => setField('companyName', e.target.value)}
                    placeholder="Supercell, Zynga..." style={INPUT_STYLE}
                    onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')} onBlur={(e) => (e.target.style.borderColor = 'var(--border)')} />
                </div>
                <div>
                  <label style={LABEL_STYLE}>Genre *</label>
                  <select required value={form.genre ?? ''} onChange={(e) => { setField('genre', e.target.value); setField('subgenre', '') }} style={SELECT_STYLE}
                    onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')} onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}>
                    <option value="">Select genre</option>
                    {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                {subgenreOptions.length > 0 && (
                  <div>
                    <label style={LABEL_STYLE}>Subgenre</label>
                    <select value={form.subgenre ?? ''} onChange={(e) => setField('subgenre', e.target.value)} style={SELECT_STYLE}
                      onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')} onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}>
                      <option value="">Select subgenre</option>
                      {subgenreOptions.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                )}
                <div>
                  <label style={LABEL_STYLE}>Platform</label>
                  <select value={form.platform ?? ''} onChange={(e) => setField('platform', e.target.value)} style={SELECT_STYLE}
                    onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')} onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}>
                    <option value="">Select platform</option>
                    {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label style={LABEL_STYLE}>Stage</label>
                  <select value={form.stage ?? ''} onChange={(e) => setField('stage', e.target.value)} style={SELECT_STYLE}
                    onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')} onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}>
                    <option value="">Select stage</option>
                    {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label style={LABEL_STYLE}>Geo</label>
                  <select value={form.geo ?? ''} onChange={(e) => setField('geo', e.target.value)} style={SELECT_STYLE}
                    onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')} onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}>
                    <option value="">Select geo</option>
                    {GEOS.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <div>
                  <label style={LABEL_STYLE}>Measure Date</label>
                  <input type="date" value={form.measureDate ?? ''} onChange={(e) => setField('measureDate', e.target.value)} style={INPUT_STYLE}
                    onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')} onBlur={(e) => (e.target.style.borderColor = 'var(--border)')} />
                </div>
              </div>
            </div>

            <div>
              <h3 style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: '0 0 16px' }}>
                Metrics
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '12px' }}>
                {METRIC_FIELDS.map(({ key, label, hint }) => (
                  <div key={key}>
                    <label style={LABEL_STYLE}>{label}</label>
                    <input type="number" step="any" value={form[key] ?? ''} onChange={(e) => setField(key, e.target.value)}
                      placeholder={hint || '—'} style={{ ...INPUT_STYLE, fontFamily: 'var(--font-geist-mono)' }}
                      onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')} onBlur={(e) => (e.target.style.borderColor = 'var(--border)')} />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label style={LABEL_STYLE}>Notes</label>
              <textarea value={form.notes ?? ''} onChange={(e) => setField('notes', e.target.value)} rows={2}
                placeholder="Any additional context..."
                style={{ ...INPUT_STYLE, resize: 'none', lineHeight: '1.5' }}
                onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')} onBlur={(e) => (e.target.style.borderColor = 'var(--border)')} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" disabled={saving} style={{
                padding: '9px 20px', fontSize: '13px', fontWeight: 600,
                background: saving ? 'var(--accent-dim)' : 'var(--accent)',
                color: saving ? 'var(--accent)' : '#0d1117',
                border: saving ? '1px solid var(--accent-border)' : '1px solid transparent',
                borderRadius: '8px', cursor: saving ? 'not-allowed' : 'pointer', transition: 'all 0.15s',
              }}>
                {saving ? 'Saving...' : 'Save Record →'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
