'use client'

import { useState, useRef, useEffect, Fragment } from 'react'
import { GENRES, SUBGENRES, PLATFORMS, STAGES, GEOS } from '@/lib/constants'
import { useUpload } from '@/lib/upload-context'

type Tab = 'upload' | 'manual'
type Phase = 'idle' | 'uploading' | 'analyzing' | 'preview' | 'saving' | 'done' | 'error'

interface BenchmarkInsight {
  key: string
  value: number
  rank: number
  peerCount: number
}

interface BenchmarkResult {
  genre: string
  subgenre?: string | null
  peerCount: number
  insights: BenchmarkInsight[]
}

const METRIC_LABELS: Record<string, string> = {
  d1Retention: 'D1 Retention', d7Retention: 'D7 Retention', d30Retention: 'D30 Retention',
  d7Roas: 'D7 ROAS', d30Roas: 'D30 ROAS', d90Roas: 'D90 ROAS',
  cpi: 'CPI', ltv: 'LTV', dau: 'DAU', mau: 'MAU',
}

function fmtBenchmark(key: string, v: number): string {
  const pct = new Set(['d1Retention','d7Retention','d14Retention','d30Retention','d60Retention','d90Retention','d7Roas','d14Roas','d30Roas','d60Roas','d90Roas','d180Roas','d365Roas'])
  const usd = new Set(['cpi','ltv','uaSpend','revenue','arpu'])
  if (pct.has(key)) return `${v.toFixed(1)}%`
  if (usd.has(key)) {
    if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`
    if (v >= 1000) return `$${(v / 1000).toFixed(1)}K`
    return `$${v.toFixed(2)}`
  }
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1000) return `${(v / 1000).toFixed(1)}K`
  return v.toLocaleString()
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

function rankColor(rank: number): string {
  if (rank >= 75) return '#3fb950'
  if (rank >= 50) return '#00E5A0'
  if (rank >= 25) return '#f0883e'
  return '#f85149'
}

function fmtFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function fmtElapsed(s: number): string {
  if (s < 60) return `${s}s`
  return `${Math.floor(s / 60)}m ${s % 60}s`
}

function getFileIcon(name?: string): string {
  if (!name) return '📄'
  const ext = name.split('.').pop()?.toLowerCase()
  if (['png','jpg','jpeg','gif','webp'].includes(ext ?? '')) return '🖼️'
  if (['xlsx','csv'].includes(ext ?? '')) return '📊'
  if (ext === 'pdf') return '📕'
  if (ext === 'pptx') return '📑'
  return '📄'
}

// --- Step pipeline ---
const PHASE_ORDER: Phase[] = ['idle', 'uploading', 'analyzing', 'preview', 'saving', 'done']
const UPLOAD_STEPS: { label: string; icon: string; phases: Phase[] }[] = [
  { label: 'Extract', icon: '📤', phases: ['uploading', 'analyzing'] },
  { label: 'Review', icon: '📋', phases: ['preview'] },
  { label: 'Save', icon: '💾', phases: ['saving', 'done'] },
]

function StepPipeline({ phase }: { phase: Phase }) {
  const curIdx = PHASE_ORDER.indexOf(phase)
  return (
    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '20px' }}>
      {UPLOAD_STEPS.map((step, i) => {
        const maxPhaseIdx = Math.max(...step.phases.map(p => PHASE_ORDER.indexOf(p)))
        const isDone = phase !== 'error' && curIdx > maxPhaseIdx
        const isActive = step.phases.includes(phase)
        return (
          <Fragment key={step.label}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px', flex: 'none' }}>
              <div style={{
                width: '34px', height: '34px', borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: isDone ? '15px' : '14px',
                background: isDone ? 'rgba(63,185,80,0.12)' : isActive ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                color: isDone ? '#3fb950' : isActive ? 'var(--accent)' : 'var(--text-muted)',
                border: `2px solid ${isDone ? '#3fb950' : isActive ? 'var(--accent)' : 'var(--border)'}`,
                animation: isActive ? 'stepGlow 2s ease-in-out infinite' : 'none',
                transition: 'all 0.3s ease',
              }}>
                {isDone ? '✓' : step.icon}
              </div>
              <span style={{
                fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.4px',
                color: isDone ? '#3fb950' : isActive ? 'var(--accent)' : 'var(--text-muted)',
                transition: 'color 0.3s',
              }}>
                {step.label}
              </span>
            </div>
            {i < UPLOAD_STEPS.length - 1 && (
              <div style={{
                flex: 1, height: '2px', margin: '0 6px', marginBottom: '18px',
                background: curIdx > maxPhaseIdx && phase !== 'error' ? '#3fb950' : 'var(--border)',
                transition: 'background 0.5s',
              }} />
            )}
          </Fragment>
        )
      })}
    </div>
  )
}

// --- Benchmark panel ---
function BenchmarkPanel({ result }: { result: BenchmarkResult }) {
  const context = result.subgenre ?? result.genre
  const hasInsights = result.insights.length > 0

  return (
    <div style={{
      background: 'rgba(0,229,160,0.04)', border: '1px solid rgba(0,229,160,0.18)',
      borderRadius: '12px', padding: '16px 18px', marginTop: '12px',
    }}>
      <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--accent)', margin: '0 0 10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        Benchmark Comparison
      </p>
      {!hasInsights || result.peerCount === 0 ? (
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
          You&apos;re one of the first {context} entries — more comparisons available as the database grows.
        </p>
      ) : (
        <>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '0 0 12px' }}>
            vs {result.peerCount} other {context} {result.peerCount === 1 ? 'game' : 'games'}
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {result.insights.map(({ key, value, rank }) => (
              <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)', minWidth: '90px' }}>
                  {METRIC_LABELS[key] ?? key}
                </span>
                <span style={{ fontSize: '12px', fontFamily: 'var(--font-geist-mono)', color: 'var(--text-primary)' }}>
                  {fmtBenchmark(key, value)}
                </span>
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'flex-end' }}>
                  <div style={{ flex: 1, maxWidth: '100px', height: '4px', background: 'var(--border)', borderRadius: '2px', overflow: 'hidden' }}>
                    <div style={{ width: `${rank}%`, height: '100%', background: rankColor(rank), borderRadius: '2px', transition: 'width 0.5s ease' }} />
                  </div>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: rankColor(rank), minWidth: '42px', textAlign: 'right' }}>
                    {ordinal(rank)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// --- Style constants ---
const METRIC_FIELDS = [
  { key: 'd1Retention', label: 'D1 Retention', hint: '0–100, e.g. 45' },
  { key: 'd7Retention', label: 'D7 Retention', hint: '0–100, e.g. 25' },
  { key: 'd14Retention', label: 'D14 Retention', hint: '0–100, e.g. 18' },
  { key: 'd30Retention', label: 'D30 Retention', hint: '0–100, e.g. 12' },
  { key: 'd60Retention', label: 'D60 Retention', hint: '0–100, e.g. 8' },
  { key: 'd90Retention', label: 'D90 Retention', hint: '0–100, e.g. 5' },
  { key: 'd7Roas', label: 'D7 ROAS', hint: '0–200+, e.g. 25' },
  { key: 'd30Roas', label: 'D30 ROAS', hint: '0–200+, e.g. 85' },
  { key: 'd90Roas', label: 'D90 ROAS', hint: '0–200+, e.g. 120' },
  { key: 'd180Roas', label: 'D180 ROAS', hint: '0–200+, e.g. 150' },
  { key: 'd365Roas', label: 'D365 ROAS', hint: '0–200+, e.g. 180' },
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
  width: '100%', padding: '8px 12px', fontSize: '13px',
  background: 'var(--bg-elevated)', border: '1px solid var(--border)',
  borderRadius: '8px', color: 'var(--text-primary)', outline: 'none',
  transition: 'border-color 0.15s',
}

const SELECT_STYLE: React.CSSProperties = {
  ...INPUT_STYLE, cursor: 'pointer', appearance: 'none',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%238b949e' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center', paddingRight: '32px',
}

const LABEL_STYLE: React.CSSProperties = {
  display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)',
  marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px',
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function IngestPanel() {
  const [tab, setTab] = useState<Tab>('upload')
  const { setUploading } = useUpload()

  // Upload tab state
  const [phase, setPhase] = useState<Phase>('idle')
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: number } | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [extractedMetrics, setExtractedMetrics] = useState<Record<string, unknown>[]>([])
  const [previewForm, setPreviewForm] = useState<Record<string, string>>({})
  const [errorMsg, setErrorMsg] = useState('')
  const [savedCount, setSavedCount] = useState(0)
  const [uploadBenchmark, setUploadBenchmark] = useState<BenchmarkResult | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const analyzeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // Manual tab state
  const [form, setForm] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [manualSaved, setManualSaved] = useState(false)
  const [manualBenchmark, setManualBenchmark] = useState<BenchmarkResult | null>(null)

  // Elapsed timer — runs during active processing phases
  useEffect(() => {
    const isProcessing = phase === 'uploading' || phase === 'analyzing' || phase === 'saving'
    if (!isProcessing) return
    setElapsed(0)
    const id = setInterval(() => setElapsed(e => e + 1), 1000)
    return () => clearInterval(id)
  }, [phase])

  async function handleFileSelect(file: File) {
    setSelectedFile({ name: file.name, size: file.size })
    setPhase('uploading')
    setErrorMsg('')
    setExtractedMetrics([])
    setUploadBenchmark(null)
    setUploading(true, file.name)

    const controller = new AbortController()
    abortRef.current = controller

    // After 1.5s, visually switch to "analyzing" while fetch continues
    analyzeTimerRef.current = setTimeout(() => {
      setPhase(p => p === 'uploading' ? 'analyzing' : p)
    }, 1500)

    const fd = new FormData()
    fd.append('file', file)

    try {
      const res = await fetch('/api/extract', { method: 'POST', body: fd, signal: controller.signal })
      clearTimeout(analyzeTimerRef.current!)

      let data: Record<string, unknown>
      try {
        data = await res.json()
      } catch {
        // Non-JSON response — likely a Vercel infrastructure error (413, 504, etc.)
        const statusText = res.status === 413 ? 'File too large for cloud processing — try a smaller file or use manual entry.'
          : res.status === 504 ? 'Request timed out. Try a smaller file.'
          : `Server error (HTTP ${res.status}). Try again.`
        setErrorMsg(statusText)
        setPhase('error')
        return
      }

      if (!res.ok) {
        setErrorMsg((data.error as string) ?? 'Extraction failed')
        setPhase('error')
        return
      }

      const metrics = (data.metrics ?? []) as Record<string, unknown>[]
      if (metrics.length === 0) {
        setErrorMsg("Claude couldn't find any metrics in this file. Try a clearer screenshot, or a CSV/Excel with labeled columns.")
        setPhase('error')
        return
      }

      setExtractedMetrics(metrics)

      // Pre-fill preview form with first extracted record
      const first = metrics[0]
      const form: Record<string, string> = {}
      for (const [k, v] of Object.entries(first)) {
        if (v != null && v !== '') form[k] = String(v)
      }
      setPreviewForm(form)
      setPhase('preview')
    } catch (err) {
      clearTimeout(analyzeTimerRef.current!)
      if ((err as Error).name === 'AbortError') {
        setPhase('idle')
        setSelectedFile(null)
      } else {
        setErrorMsg((err as Error).message ?? 'Network error — check your connection')
        setPhase('error')
      }
    } finally {
      setUploading(false)
    }
  }

  function handleCancel() {
    clearTimeout(analyzeTimerRef.current!)
    abortRef.current?.abort()
    setPhase('idle')
    setSelectedFile(null)
    setUploading(false)
  }

  async function handlePreviewSave() {
    setPhase('saving')
    setUploading(true, selectedFile?.name)

    const body: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(previewForm)) {
      if (v !== '') body[k] = v
    }

    try {
      const res = await fetch('/api/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Save failed')

      // Save any additional extracted records as-is (batch)
      if (extractedMetrics.length > 1) {
        await Promise.all(
          extractedMetrics.slice(1).map(m =>
            fetch('/api/ingest', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(m),
            })
          )
        )
      }

      setSavedCount(extractedMetrics.length)
      if (data.benchmark) setUploadBenchmark(data.benchmark)
      setPhase('done')
    } catch (err) {
      setErrorMsg((err as Error).message ?? 'Save failed')
      setPhase('error')
    } finally {
      setUploading(false)
    }
  }

  function resetUpload() {
    setPhase('idle')
    setSelectedFile(null)
    setExtractedMetrics([])
    setPreviewForm({})
    setErrorMsg('')
    setSavedCount(0)
    setUploadBenchmark(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  function setPreviewField(key: string, value: string) {
    setPreviewForm(prev => ({ ...prev, [key]: value }))
  }

  // Manual entry handlers
  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setManualBenchmark(null)
    setManualSaved(false)

    const body: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(form)) {
      if (v !== '') body[k] = v
    }

    try {
      const res = await fetch('/api/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (res.ok) {
        setManualSaved(true)
        if (data.benchmark) setManualBenchmark(data.benchmark)
      }
    } catch {
      // silent — form stays editable
    }
    setSaving(false)
  }

  function setField(key: string, value: string) {
    setForm(prev => ({ ...prev, [key]: value }))
  }

  const selectedGenre = form.genre ?? ''
  const subgenreOptions = SUBGENRES[selectedGenre] ?? []

  // Which metric fields have extracted values (for preview highlight)
  const extractedKeys = new Set(Object.keys(previewForm).filter(k =>
    METRIC_FIELDS.some(f => f.key === k)
  ))

  return (
    <>
      <style>{`
        @keyframes stepGlow {
          0%, 100% { box-shadow: 0 0 0 0 rgba(0,229,160,0.2); }
          50% { box-shadow: 0 0 0 6px rgba(0,229,160,0); }
        }
        @keyframes shimmer {
          0% { transform: translateX(-200%); }
          100% { transform: translateX(400%); }
        }
        @keyframes dotPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>

      <div style={CARD}>
        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
          {(['upload', 'manual'] as Tab[]).map((t) => (
            <button key={t} onClick={() => setTab(t)} style={{
              padding: '14px 24px', fontSize: '13px',
              fontWeight: tab === t ? 600 : 400,
              color: tab === t ? 'var(--text-primary)' : 'var(--text-muted)',
              background: 'none', border: 'none',
              borderBottom: `2px solid ${tab === t ? 'var(--accent)' : 'transparent'}`,
              marginBottom: '-1px', cursor: 'pointer', transition: 'all 0.15s',
            }}>
              {t === 'upload' ? 'Upload File' : 'Manual Entry'}
            </button>
          ))}
        </div>

        <div style={{ padding: '28px' }}>

          {/* ── UPLOAD TAB ─────────────────────────────────── */}
          {tab === 'upload' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>

              {/* IDLE — drop zone */}
              {phase === 'idle' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                    Upload screenshots, Excel/CSV files, PDFs, or PowerPoint decks. Claude extracts metrics automatically.
                  </p>
                  <div
                    onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFileSelect(f) }}
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                    onDragLeave={() => setDragOver(false)}
                    onClick={() => fileRef.current?.click()}
                    style={{
                      border: `2px dashed ${dragOver ? 'var(--accent)' : 'var(--border)'}`,
                      borderRadius: '12px', padding: '56px 24px', textAlign: 'center',
                      cursor: 'pointer', transition: 'all 0.15s',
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
                    <input ref={fileRef} type="file" style={{ display: 'none' }}
                      accept=".png,.jpg,.jpeg,.gif,.webp,.xlsx,.csv,.pdf,.pptx"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileSelect(f) }} />
                  </div>
                </div>
              )}

              {/* UPLOADING / ANALYZING — pipeline in progress */}
              {(phase === 'uploading' || phase === 'analyzing') && (
                <div style={{ animation: 'fadeIn 0.25s ease' }}>
                  <StepPipeline phase={phase} />

                  {/* File card */}
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '12px',
                    padding: '12px 14px', background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)', borderRadius: '10px', marginBottom: '16px',
                  }}>
                    <span style={{ fontSize: '22px', flexShrink: 0 }}>{getFileIcon(selectedFile?.name)}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {selectedFile?.name}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {fmtFileSize(selectedFile?.size ?? 0)}
                      </div>
                    </div>
                    <button
                      onClick={handleCancel}
                      style={{ fontSize: '12px', color: 'var(--text-muted)', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '6px', padding: '5px 12px', cursor: 'pointer', transition: 'all 0.15s', flexShrink: 0 }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--red)'; e.currentTarget.style.borderColor = 'rgba(248,81,73,0.4)' }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.borderColor = 'var(--border)' }}
                    >
                      Cancel
                    </button>
                  </div>

                  {/* Status row */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                    <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: '#58a6ff', animation: 'dotPulse 1s ease-in-out infinite', flexShrink: 0 }} />
                    <span style={{ fontSize: '13px', color: '#58a6ff', fontWeight: 500 }}>
                      {phase === 'uploading'
                        ? `Uploading ${selectedFile?.name}…`
                        : 'Claude is analyzing your file…'}
                    </span>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontFamily: 'var(--font-geist-mono)', marginLeft: 'auto' }}>
                      {fmtElapsed(elapsed)}
                    </span>
                  </div>

                  {/* Indeterminate progress bar */}
                  <div style={{ height: '3px', background: 'var(--border)', borderRadius: '2px', overflow: 'hidden' }}>
                    <div style={{ width: '35%', height: '100%', background: '#58a6ff', borderRadius: '2px', animation: 'shimmer 1.8s ease-in-out infinite' }} />
                  </div>
                </div>
              )}

              {/* PREVIEW — editable extracted metrics */}
              {phase === 'preview' && (
                <div style={{ animation: 'fadeIn 0.3s ease' }}>
                  <StepPipeline phase={phase} />

                  {/* Header */}
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '20px', gap: '12px' }}>
                    <div>
                      <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 4px' }}>
                        Review extracted metrics
                      </p>
                      <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>
                        {extractedMetrics.length === 1
                          ? `Claude found ${extractedKeys.size} metric${extractedKeys.size !== 1 ? 's' : ''} — edit any field before saving.`
                          : `Claude found ${extractedMetrics.length} records. Showing record 1 for review — the rest will be saved as-is.`
                        }
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, fontSize: '11px', color: 'var(--text-muted)', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', padding: '5px 10px' }}>
                      <span>{getFileIcon(selectedFile?.name)}</span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '140px' }}>
                        {selectedFile?.name}
                      </span>
                    </div>
                  </div>

                  {/* Classification fields */}
                  <div style={{ marginBottom: '20px' }}>
                    <h3 style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: '0 0 12px' }}>
                      Classification
                    </h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '10px' }}>
                      {[
                        { key: 'companyName', label: 'Company', type: 'text', placeholder: 'Studio/company name' },
                        { key: 'gameName', label: 'Game Name', type: 'text', placeholder: 'Specific game title' },
                        { key: 'genre', label: 'Genre', type: 'select', options: ['', ...GENRES] },
                        { key: 'platform', label: 'Platform', type: 'select', options: ['', ...PLATFORMS] },
                        { key: 'stage', label: 'Stage', type: 'select', options: ['', ...STAGES] },
                        { key: 'geo', label: 'Geo', type: 'select', options: ['', ...GEOS] },
                      ].map(({ key, label, type, placeholder, options }) => (
                        <div key={key}>
                          <label style={LABEL_STYLE}>{label}</label>
                          {type === 'select' ? (
                            <select value={previewForm[key] ?? ''} onChange={e => setPreviewField(key, e.target.value)} style={SELECT_STYLE}
                              onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')} onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}>
                              {(options ?? []).map(o => <option key={o} value={o}>{o || `Select ${label}`}</option>)}
                            </select>
                          ) : (
                            <input type="text" value={previewForm[key] ?? ''} onChange={e => setPreviewField(key, e.target.value)}
                              placeholder={placeholder} style={INPUT_STYLE}
                              onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')} onBlur={(e) => (e.target.style.borderColor = 'var(--border)')} />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Metric fields — show extracted ones highlighted, rest dimmed */}
                  <div style={{ marginBottom: '20px' }}>
                    <h3 style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      Metrics
                      {extractedKeys.size > 0 && (
                        <span style={{ fontSize: '10px', color: 'var(--accent)', background: 'var(--accent-dim)', border: '1px solid var(--accent-border)', borderRadius: '4px', padding: '1px 6px', fontWeight: 500 }}>
                          {extractedKeys.size} extracted
                        </span>
                      )}
                    </h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '8px' }}>
                      {METRIC_FIELDS.map(({ key, label, hint }) => {
                        const hasValue = extractedKeys.has(key)
                        return (
                          <div key={key} style={{
                            padding: '8px', borderRadius: '8px',
                            background: hasValue ? 'rgba(0,229,160,0.04)' : 'transparent',
                            border: `1px solid ${hasValue ? 'rgba(0,229,160,0.15)' : 'transparent'}`,
                          }}>
                            <label style={{ ...LABEL_STYLE, color: hasValue ? 'var(--accent)' : 'var(--text-muted)' }}>{label}</label>
                            <input type="number" step="any" value={previewForm[key] ?? ''} onChange={e => setPreviewField(key, e.target.value)}
                              placeholder={hint || '—'}
                              style={{ ...INPUT_STYLE, fontFamily: 'var(--font-geist-mono)', background: hasValue ? 'var(--bg-elevated)' : 'var(--bg-elevated)', opacity: hasValue ? 1 : 0.5 }}
                              onFocus={(e) => { e.target.style.borderColor = 'var(--accent)'; e.target.style.opacity = '1' }}
                              onBlur={(e) => { e.target.style.borderColor = 'var(--border)'; e.target.style.opacity = previewForm[key] ? '1' : '0.5' }} />
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '4px' }}>
                    <button onClick={resetUpload} style={{ fontSize: '13px', color: 'var(--text-muted)', background: 'none', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px 16px', cursor: 'pointer', transition: 'all 0.15s' }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.borderColor = 'var(--text-muted)' }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.borderColor = 'var(--border)' }}>
                      ← Start over
                    </button>
                    <button onClick={handlePreviewSave} style={{ padding: '9px 20px', fontSize: '13px', fontWeight: 600, background: 'var(--accent)', color: '#0d1117', border: '1px solid transparent', borderRadius: '8px', cursor: 'pointer', transition: 'all 0.15s' }}>
                      {extractedMetrics.length > 1 ? `Save ${extractedMetrics.length} records →` : 'Save to database →'}
                    </button>
                  </div>
                </div>
              )}

              {/* SAVING */}
              {phase === 'saving' && (
                <div style={{ animation: 'fadeIn 0.2s ease' }}>
                  <StepPipeline phase={phase} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '16px 0' }}>
                    <span style={{ display: 'inline-block', width: '14px', height: '14px', border: '2px solid var(--accent)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite', flexShrink: 0 }} />
                    <span style={{ fontSize: '13px', color: 'var(--accent)', fontWeight: 500 }}>Saving to database…</span>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontFamily: 'var(--font-geist-mono)', marginLeft: 'auto' }}>{fmtElapsed(elapsed)}</span>
                  </div>
                </div>
              )}

              {/* DONE */}
              {phase === 'done' && (
                <div style={{ animation: 'fadeIn 0.3s ease' }}>
                  <StepPipeline phase={phase} />

                  <div style={{ padding: '14px 16px', borderRadius: '10px', background: 'rgba(63,185,80,0.08)', border: '1px solid rgba(63,185,80,0.2)', marginBottom: uploadBenchmark ? '0' : '0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                      <div>
                        <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--green)', margin: '0 0 4px' }}>
                          ✓ Saved {savedCount} {savedCount === 1 ? 'record' : 'records'}
                        </p>
                        <div style={{ display: 'flex', gap: '12px', fontSize: '12px' }}>
                          <a href="/browse" style={{ color: 'var(--accent)', textDecoration: 'none' }}>View in database →</a>
                        </div>
                      </div>
                      <button onClick={resetUpload} style={{ fontSize: '12px', color: 'var(--text-muted)', background: 'none', border: '1px solid var(--border)', borderRadius: '6px', padding: '5px 12px', cursor: 'pointer', transition: 'all 0.15s', flexShrink: 0 }}
                        onMouseEnter={(e) => e.currentTarget.style.color = 'var(--text-secondary)'}
                        onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>
                        Upload another
                      </button>
                    </div>
                  </div>

                  {uploadBenchmark && <BenchmarkPanel result={uploadBenchmark} />}
                </div>
              )}

              {/* ERROR */}
              {phase === 'error' && (
                <div style={{ animation: 'fadeIn 0.25s ease' }}>
                  <div style={{ padding: '16px 18px', borderRadius: '12px', background: 'rgba(248,81,73,0.08)', border: '1px solid rgba(248,81,73,0.25)' }}>
                    <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--red)', margin: '0 0 6px' }}>
                      ⚠ Extraction failed
                    </p>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 14px', lineHeight: '1.5' }}>
                      {errorMsg}
                    </p>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button onClick={resetUpload} style={{ fontSize: '13px', fontWeight: 600, background: 'var(--accent)', color: '#0d1117', border: 'none', borderRadius: '8px', padding: '8px 18px', cursor: 'pointer' }}>
                        Try again
                      </button>
                      <button onClick={() => setTab('manual')} style={{ fontSize: '13px', color: 'var(--text-muted)', background: 'none', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px 18px', cursor: 'pointer' }}>
                        Enter manually
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── MANUAL ENTRY TAB ───────────────────────────── */}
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
                    <label style={LABEL_STYLE}>Game Name</label>
                    <input type="text" value={form.gameName ?? ''} onChange={(e) => setField('gameName', e.target.value)}
                      placeholder="Clash of Clans, Candy Crush..." style={INPUT_STYLE}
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

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                {manualSaved && (
                  <div style={{ display: 'flex', gap: '12px', fontSize: '12px' }}>
                    <a href="/browse" style={{ color: 'var(--accent)', textDecoration: 'none' }}>View in database →</a>
                    <button type="button" onClick={() => { setForm({}); setManualSaved(false); setManualBenchmark(null) }}
                      style={{ fontSize: '12px', color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                      Add another
                    </button>
                  </div>
                )}
                <button type="submit" disabled={saving} style={{
                  marginLeft: 'auto', padding: '9px 20px', fontSize: '13px', fontWeight: 600,
                  background: saving ? 'var(--accent-dim)' : 'var(--accent)',
                  color: saving ? 'var(--accent)' : '#0d1117',
                  border: saving ? '1px solid var(--accent-border)' : '1px solid transparent',
                  borderRadius: '8px', cursor: saving ? 'not-allowed' : 'pointer', transition: 'all 0.15s',
                }}>
                  {saving ? 'Saving…' : manualSaved ? 'Saved ✓' : 'Save Record →'}
                </button>
              </div>

              {manualBenchmark && <BenchmarkPanel result={manualBenchmark} />}
            </form>
          )}
        </div>
      </div>
    </>
  )
}
