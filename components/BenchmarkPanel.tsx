'use client'

import { useState, useRef, useEffect, Fragment } from 'react'
import { GENRES, SUBGENRES, PLATFORMS } from '@/lib/constants'
import type { BenchmarkComparison } from '@/lib/claude'

type Tab = 'upload' | 'manual'
type Phase = 'input' | 'extracting' | 'genre-confirm' | 'comparing' | 'results' | 'error'

interface BenchmarkResult {
  narrative: string
  comparisons: BenchmarkComparison[]
  peerCount: number
  genre: string
  subgenre: string | null
}

// ─── Shared helpers ────────────────────────────────────────────────────────────

const METRIC_LABELS: Record<string, string> = {
  d1Retention: 'D1 Retention', d7Retention: 'D7 Retention', d30Retention: 'D30 Retention',
  d7Roas: 'D7 ROAS', d30Roas: 'D30 ROAS', d90Roas: 'D90 ROAS',
  cpi: 'CPI', ltv: 'LTV', dau: 'DAU', mau: 'MAU',
}

const IS_PCT = new Set(['d1Retention','d7Retention','d14Retention','d30Retention','d60Retention','d90Retention','d7Roas','d14Roas','d30Roas','d60Roas','d90Roas','d180Roas','d365Roas'])
const IS_USD = new Set(['cpi','ltv','uaSpend','revenue','arpu'])

function fmt(key: string, v: number): string {
  if (IS_PCT.has(key)) return `${v.toFixed(1)}%`
  if (IS_USD.has(key)) {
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

function fmtElapsed(s: number): string {
  if (s < 60) return `${s}s`
  return `${Math.floor(s / 60)}m ${s % 60}s`
}

function getFileIcon(name?: string): string {
  const ext = name?.split('.').pop()?.toLowerCase()
  if (['png','jpg','jpeg','gif','webp'].includes(ext ?? '')) return '🖼️'
  if (['xlsx','csv'].includes(ext ?? '')) return '📊'
  if (ext === 'pdf') return '📕'
  if (ext === 'pptx') return '📑'
  return '📄'
}

function fmtFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

// ─── Metric comparison row ──────────────────────────────────────────────────

function ComparisonRow({ c }: { c: BenchmarkComparison }) {
  const color = rankColor(c.rank)
  const [mounted, setMounted] = useState(false)
  useEffect(() => { const t = setTimeout(() => setMounted(true), 50); return () => clearTimeout(t) }, [])

  return (
    <div style={{
      padding: '14px 18px',
      borderBottom: '1px solid var(--border-subtle)',
      display: 'grid',
      gridTemplateColumns: '130px 1fr 110px',
      alignItems: 'center',
      gap: '16px',
    }}>
      {/* Left: label + value */}
      <div>
        <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '3px' }}>
          {METRIC_LABELS[c.key] ?? c.key}
        </div>
        <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-geist-mono)' }}>
          {fmt(c.key, c.value)}
        </div>
      </div>

      {/* Center: distribution bar */}
      <div>
        {/* Bar */}
        <div style={{ position: 'relative', height: '24px', marginBottom: '6px' }}>
          {/* Track */}
          <div style={{ position: 'absolute', top: '10px', left: 0, right: 0, height: '4px', background: 'var(--bg-elevated)', borderRadius: '2px' }} />
          {/* IQR band (P25–P75 in percentile space = 25%–75% of track) */}
          <div style={{ position: 'absolute', top: '10px', left: '25%', width: '50%', height: '4px', background: 'rgba(88,166,255,0.18)', borderRadius: '1px' }} />
          {/* Tick: P25 */}
          <div style={{ position: 'absolute', top: '7px', left: '25%', width: '1px', height: '10px', background: 'var(--border)', transform: 'translateX(-50%)' }} />
          {/* Tick: median */}
          <div style={{ position: 'absolute', top: '7px', left: '50%', width: '1px', height: '10px', background: 'var(--border)', transform: 'translateX(-50%)' }} />
          {/* Tick: P75 */}
          <div style={{ position: 'absolute', top: '7px', left: '75%', width: '1px', height: '10px', background: 'var(--border)', transform: 'translateX(-50%)' }} />
          {/* Company dot */}
          <div style={{
            position: 'absolute',
            top: '4px',
            left: `${Math.min(Math.max(c.rank, 2), 98)}%`,
            transform: 'translateX(-50%)',
            width: '16px', height: '16px',
            borderRadius: '50%',
            background: color,
            border: '2px solid var(--bg-surface)',
            boxShadow: `0 0 8px ${color}60`,
            transition: 'left 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)',
            ...(mounted ? {} : { left: '0%' }),
          }} />
        </div>
        {/* Axis labels */}
        <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative' }}>
          <span style={{ position: 'absolute', left: '25%', transform: 'translateX(-50%)', fontSize: '10px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
            P25 {fmt(c.key, c.p25)}
          </span>
          <span style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', fontSize: '10px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
            Med {fmt(c.key, c.median)}
          </span>
          <span style={{ position: 'absolute', left: '75%', transform: 'translateX(-50%)', fontSize: '10px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
            P75 {fmt(c.key, c.p75)}
          </span>
        </div>
      </div>

      {/* Right: rank + peer count */}
      <div style={{ textAlign: 'right' }}>
        <div style={{
          display: 'inline-block',
          padding: '4px 10px',
          borderRadius: '20px',
          fontSize: '13px', fontWeight: 700,
          color: color,
          background: `${color}18`,
          border: `1px solid ${color}40`,
          marginBottom: '4px',
        }}>
          {ordinal(c.rank)}
        </div>
        <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>n={c.peerCount}</div>
      </div>
    </div>
  )
}

// ─── Results panel ──────────────────────────────────────────────────────────

function ResultsPanel({ result, companyName, onReset }: { result: BenchmarkResult; companyName: string; onReset: () => void }) {
  const context = result.subgenre ?? result.genre
  const topQuartile = result.comparisons.filter(c => c.rank >= 75).length
  const bottomQuartile = result.comparisons.filter(c => c.rank < 25).length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', animation: 'fadeIn 0.35s ease' }}>
      {/* Header */}
      <div style={{
        background: 'rgba(22,27,34,0.88)',
        backdropFilter: 'blur(12px)',
        border: '1px solid var(--border)',
        borderRadius: '14px',
        padding: '18px 20px',
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px',
      }}>
        <div>
          <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 4px' }}>
            {companyName ? `${companyName} · ` : ''}{context} Benchmark
          </p>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '0 0 10px' }}>
            Based on {result.peerCount} {context} {result.peerCount === 1 ? 'game' : 'games'} in our database
          </p>
          {/* Quick summary chips */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {topQuartile > 0 && (
              <span style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '12px', background: 'rgba(63,185,80,0.1)', border: '1px solid rgba(63,185,80,0.25)', color: '#3fb950' }}>
                {topQuartile} top-quartile metric{topQuartile !== 1 ? 's' : ''}
              </span>
            )}
            {bottomQuartile > 0 && (
              <span style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '12px', background: 'rgba(248,81,73,0.1)', border: '1px solid rgba(248,81,73,0.25)', color: '#f85149' }}>
                {bottomQuartile} below P25
              </span>
            )}
          </div>
        </div>
        <button onClick={onReset} style={{ fontSize: '12px', color: 'var(--text-muted)', background: 'none', border: '1px solid var(--border)', borderRadius: '8px', padding: '7px 14px', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--text-secondary)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}>
          New benchmark
        </button>
      </div>

      {/* Narrative */}
      {result.narrative && (
        <div style={{
          background: 'rgba(22,27,34,0.6)',
          border: '1px solid var(--border)',
          borderLeft: '3px solid var(--accent)',
          borderRadius: '10px',
          padding: '14px 16px',
          fontSize: '13px',
          lineHeight: '1.6',
          color: 'var(--text-secondary)',
        }}>
          {result.narrative}
        </div>
      )}

      {/* Comparison rows */}
      {result.comparisons.length > 0 ? (
        <div style={{
          background: 'rgba(22,27,34,0.88)',
          backdropFilter: 'blur(12px)',
          border: '1px solid var(--border)',
          borderRadius: '14px',
          overflow: 'hidden',
        }}>
          <div style={{ padding: '10px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <p style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 }}>
              Metric Breakdown
            </p>
            <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: 0 }}>
              {result.comparisons.length} metrics compared
            </p>
          </div>
          {/* Column headers */}
          <div style={{ padding: '8px 18px', borderBottom: '1px solid var(--border-subtle)', display: 'grid', gridTemplateColumns: '130px 1fr 110px', gap: '16px', background: 'rgba(0,0,0,0.15)' }}>
            <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Metric</span>
            <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Distribution (P25 | Median | P75)</span>
            <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', textAlign: 'right' }}>Rank</span>
          </div>
          {result.comparisons.map(c => <ComparisonRow key={c.key} c={c} />)}
        </div>
      ) : (
        <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '14px' }}>
          No matching metrics found in the database for {context} games.
        </div>
      )}
    </div>
  )
}

// ─── Style constants ─────────────────────────────────────────────────────────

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
  background: 'var(--bg-surface)', border: '1px solid var(--border)',
  borderRadius: '12px', overflow: 'hidden', boxShadow: '0 4px 24px rgba(0,0,0,0.3)',
}

const INPUT_STYLE: React.CSSProperties = {
  width: '100%', padding: '8px 12px', fontSize: '13px',
  background: 'var(--bg-elevated)', border: '1px solid var(--border)',
  borderRadius: '8px', color: 'var(--text-primary)', outline: 'none', transition: 'border-color 0.15s',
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

export default function BenchmarkPanel() {
  const [tab, setTab] = useState<Tab>('upload')
  const [phase, setPhase] = useState<Phase>('input')
  const [elapsed, setElapsed] = useState(0)

  // Upload state
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: number } | null>(null)
  const [extractedMetrics, setExtractedMetrics] = useState<Record<string, unknown>>({})
  const [dragOver, setDragOver] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const analyzeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // Genre confirmation (when not extracted from file)
  const [pendingGenre, setPendingGenre] = useState('')
  const [pendingSubgenre, setPendingSubgenre] = useState('')

  // Manual form
  const [form, setForm] = useState<Record<string, string>>({})

  // Shared
  const [companyName, setCompanyName] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [result, setResult] = useState<BenchmarkResult | null>(null)

  // Elapsed timer
  useEffect(() => {
    if (phase !== 'extracting' && phase !== 'comparing') return
    setElapsed(0)
    const id = setInterval(() => setElapsed(e => e + 1), 1000)
    return () => clearInterval(id)
  }, [phase])

  // ── Upload flow ─────────────────────────────────────────────────────────────

  async function handleFileSelect(file: File) {
    setSelectedFile({ name: file.name, size: file.size })
    setPhase('extracting')
    setErrorMsg('')

    const controller = new AbortController()
    abortRef.current = controller

    analyzeTimerRef.current = setTimeout(() => {
      setPhase(p => p === 'extracting' ? 'extracting' : p)
    }, 1500)

    const fd = new FormData()
    fd.append('file', file)

    try {
      const res = await fetch('/api/extract', { method: 'POST', body: fd, signal: controller.signal })
      clearTimeout(analyzeTimerRef.current!)
      const data = await res.json()

      if (!res.ok) { setErrorMsg(data.error ?? 'Extraction failed'); setPhase('error'); return }

      const metrics = (data.metrics ?? []) as Record<string, unknown>[]
      if (metrics.length === 0) {
        setErrorMsg("Claude couldn't find metrics in this file. Try a clearer screenshot or labeled CSV.")
        setPhase('error')
        return
      }

      const first = metrics[0]
      setExtractedMetrics(first)
      if (first.companyName && typeof first.companyName === 'string') setCompanyName(first.companyName)

      const genre = typeof first.genre === 'string' ? first.genre : ''
      const subgenre = typeof first.subgenre === 'string' ? first.subgenre : ''

      if (!genre) {
        setPendingGenre('')
        setPendingSubgenre('')
        setPhase('genre-confirm')
      } else {
        setPendingGenre(genre)
        setPendingSubgenre(subgenre)
        await runBenchmark(first, genre, subgenre, companyName || (typeof first.companyName === 'string' ? first.companyName : ''))
      }
    } catch (err) {
      clearTimeout(analyzeTimerRef.current!)
      if ((err as Error).name !== 'AbortError') {
        setErrorMsg((err as Error).message ?? 'Network error')
        setPhase('error')
      } else {
        setPhase('input')
        setSelectedFile(null)
      }
    }
  }

  async function handleGenreConfirm() {
    if (!pendingGenre) return
    await runBenchmark(extractedMetrics, pendingGenre, pendingSubgenre, companyName)
  }

  // ── Manual submit ───────────────────────────────────────────────────────────

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault()
    const genre = form.genre ?? ''
    if (!genre) return
    const metrics: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(form)) {
      if (v !== '') metrics[k] = v
    }
    await runBenchmark(metrics, genre, form.subgenre ?? '', form.companyName ?? '')
  }

  // ── Core benchmark call ──────────────────────────────────────────────────────

  async function runBenchmark(
    metrics: Record<string, unknown>,
    genre: string,
    subgenre: string,
    name: string
  ) {
    setPhase('comparing')
    setErrorMsg('')

    // Convert string metrics to numbers
    const numericMetrics: Record<string, number> = {}
    for (const [k, v] of Object.entries(metrics)) {
      const n = parseFloat(String(v))
      if (!isNaN(n)) numericMetrics[k] = n
    }

    try {
      const res = await fetch('/api/benchmark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ metrics: numericMetrics, genre, subgenre: subgenre || undefined, companyName: name || undefined }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Benchmark failed')
      setResult(data)
      setPhase('results')
    } catch (err) {
      setErrorMsg((err as Error).message ?? 'Benchmark failed')
      setPhase('error')
    }
  }

  function reset() {
    setPhase('input')
    setSelectedFile(null)
    setExtractedMetrics({})
    setForm({})
    setCompanyName('')
    setErrorMsg('')
    setResult(null)
    setPendingGenre('')
    setPendingSubgenre('')
    if (fileRef.current) fileRef.current.value = ''
  }

  function setField(key: string, value: string) {
    setForm(prev => ({ ...prev, [key]: value }))
  }

  const selectedGenre = form.genre ?? ''
  const subgenreOptions = SUBGENRES[selectedGenre] ?? []
  const pendingSubgenreOptions = SUBGENRES[pendingGenre] ?? []

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <>
      <style>{`
        @keyframes dotPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
        @keyframes shimmer { 0% { transform: translateX(-200%); } 100% { transform: translateX(400%); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      {/* Results view */}
      {phase === 'results' && result && (
        <ResultsPanel
          result={result}
          companyName={companyName}
          onReset={reset}
        />
      )}

      {/* Input card — shown when not in results */}
      {phase !== 'results' && (
        <div style={CARD}>
          {/* Tabs */}
          <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
            {(['upload', 'manual'] as Tab[]).map(t => (
              <button key={t} onClick={() => { setTab(t); if (phase === 'error') setPhase('input') }} style={{
                padding: '14px 24px', fontSize: '13px',
                fontWeight: tab === t ? 600 : 400,
                color: tab === t ? 'var(--text-primary)' : 'var(--text-muted)',
                background: 'none', border: 'none',
                borderBottom: `2px solid ${tab === t ? 'var(--accent)' : 'transparent'}`,
                marginBottom: '-1px', cursor: 'pointer', transition: 'all 0.15s',
              }}>
                {t === 'upload' ? 'Upload File' : 'Enter Metrics'}
              </button>
            ))}
          </div>

          <div style={{ padding: '28px' }}>

            {/* EXTRACTING ─────────────────────────────────────────── */}
            {(phase === 'extracting' || phase === 'comparing') && (
              <div style={{ animation: 'fadeIn 0.2s ease' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '10px', marginBottom: '16px' }}>
                  <span style={{ fontSize: '22px' }}>{phase === 'comparing' ? '📊' : getFileIcon(selectedFile?.name)}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {phase === 'comparing' ? 'Querying benchmark database…' : selectedFile?.name}
                    </div>
                    {selectedFile && phase === 'extracting' && (
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{fmtFileSize(selectedFile.size)}</div>
                    )}
                  </div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontFamily: 'var(--font-geist-mono)', flexShrink: 0 }}>{fmtElapsed(elapsed)}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                  <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: '#58a6ff', animation: 'dotPulse 1s ease-in-out infinite' }} />
                  <span style={{ fontSize: '13px', color: '#58a6ff', fontWeight: 500 }}>
                    {phase === 'extracting' ? 'Claude is extracting metrics…' : 'Running benchmark comparison…'}
                  </span>
                </div>
                <div style={{ height: '3px', background: 'var(--border)', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{ width: '35%', height: '100%', background: '#58a6ff', borderRadius: '2px', animation: 'shimmer 1.8s ease-in-out infinite' }} />
                </div>
                {phase === 'extracting' && (
                  <div style={{ marginTop: '12px', textAlign: 'right' }}>
                    <button onClick={() => { abortRef.current?.abort(); setPhase('input'); setSelectedFile(null) }}
                      style={{ fontSize: '12px', color: 'var(--text-muted)', background: 'none', border: '1px solid var(--border)', borderRadius: '6px', padding: '5px 12px', cursor: 'pointer' }}>
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* GENRE CONFIRM ───────────────────────────────────────── */}
            {phase === 'genre-confirm' && (
              <div style={{ animation: 'fadeIn 0.25s ease' }}>
                <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 6px' }}>
                  What genre is this game?
                </p>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 20px' }}>
                  Claude couldn&apos;t detect the genre automatically. Select to continue.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
                  <div>
                    <label style={LABEL_STYLE}>Genre *</label>
                    <select required value={pendingGenre} onChange={e => { setPendingGenre(e.target.value); setPendingSubgenre('') }} style={SELECT_STYLE}
                      onFocus={e => (e.target.style.borderColor = 'var(--accent)')} onBlur={e => (e.target.style.borderColor = 'var(--border)')}>
                      <option value="">Select genre</option>
                      {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  {pendingSubgenreOptions.length > 0 && (
                    <div>
                      <label style={LABEL_STYLE}>Subgenre</label>
                      <select value={pendingSubgenre} onChange={e => setPendingSubgenre(e.target.value)} style={SELECT_STYLE}
                        onFocus={e => (e.target.style.borderColor = 'var(--accent)')} onBlur={e => (e.target.style.borderColor = 'var(--border)')}>
                        <option value="">Select subgenre</option>
                        {pendingSubgenreOptions.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                  <button onClick={() => { setPhase('input'); setSelectedFile(null) }} style={{ fontSize: '13px', color: 'var(--text-muted)', background: 'none', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px 16px', cursor: 'pointer' }}>
                    Cancel
                  </button>
                  <button onClick={handleGenreConfirm} disabled={!pendingGenre} style={{ fontSize: '13px', fontWeight: 600, background: pendingGenre ? 'var(--accent)' : 'var(--accent-dim)', color: pendingGenre ? '#0d1117' : 'var(--accent)', border: '1px solid transparent', borderRadius: '8px', padding: '8px 20px', cursor: pendingGenre ? 'pointer' : 'not-allowed' }}>
                    Run Benchmark →
                  </button>
                </div>
              </div>
            )}

            {/* UPLOAD TAB — idle/error ─────────────────────────────── */}
            {tab === 'upload' && (phase === 'input' || phase === 'error') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {phase === 'error' && (
                  <div style={{ padding: '12px 16px', borderRadius: '10px', background: 'rgba(248,81,73,0.08)', border: '1px solid rgba(248,81,73,0.25)', fontSize: '13px', color: 'var(--red)' }}>
                    ⚠ {errorMsg}
                  </div>
                )}
                <div>
                  <label style={LABEL_STYLE}>Company Name (optional)</label>
                  <input type="text" value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder="e.g. Supercell, Hypothetical Game Co." style={INPUT_STYLE}
                    onFocus={e => (e.target.style.borderColor = 'var(--accent)')} onBlur={e => (e.target.style.borderColor = 'var(--border)')} />
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                  Upload a screenshot, deck, or spreadsheet with game metrics. Claude extracts and benchmarks automatically.
                </p>
                <div
                  onDrop={e => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFileSelect(f) }}
                  onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                  onDragLeave={() => setDragOver(false)}
                  onClick={() => fileRef.current?.click()}
                  style={{
                    border: `2px dashed ${dragOver ? 'var(--accent)' : 'var(--border)'}`,
                    borderRadius: '12px', padding: '48px 24px', textAlign: 'center', cursor: 'pointer',
                    transition: 'all 0.15s', background: dragOver ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                  }}
                  onMouseEnter={e => { if (!dragOver) (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--text-muted)' }}
                  onMouseLeave={e => { if (!dragOver) (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border)' }}
                >
                  <div style={{ fontSize: '36px', marginBottom: '10px' }}>📊</div>
                  <p style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)', margin: '0 0 6px' }}>Drop a file or click to browse</p>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>PNG, JPG, XLSX, CSV, PDF, PPTX — max 20MB</p>
                  <input ref={fileRef} type="file" style={{ display: 'none' }}
                    accept=".png,.jpg,.jpeg,.gif,.webp,.xlsx,.csv,.pdf,.pptx"
                    onChange={e => { const f = e.target.files?.[0]; if (f) handleFileSelect(f) }} />
                </div>
              </div>
            )}

            {/* MANUAL TAB — idle/error ─────────────────────────────── */}
            {tab === 'manual' && (phase === 'input' || phase === 'error') && (
              <form onSubmit={handleManualSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                {phase === 'error' && (
                  <div style={{ padding: '12px 16px', borderRadius: '10px', background: 'rgba(248,81,73,0.08)', border: '1px solid rgba(248,81,73,0.25)', fontSize: '13px', color: 'var(--red)' }}>
                    ⚠ {errorMsg}
                  </div>
                )}

                <div>
                  <h3 style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: '0 0 12px' }}>Classification</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '12px' }}>
                    <div>
                      <label style={LABEL_STYLE}>Company Name</label>
                      <input type="text" value={form.companyName ?? ''} onChange={e => setField('companyName', e.target.value)}
                        placeholder="Studio/company name" style={INPUT_STYLE}
                        onFocus={e => (e.target.style.borderColor = 'var(--accent)')} onBlur={e => (e.target.style.borderColor = 'var(--border)')} />
                    </div>
                    <div>
                      <label style={LABEL_STYLE}>Game Name</label>
                      <input type="text" value={form.gameName ?? ''} onChange={e => setField('gameName', e.target.value)}
                        placeholder="Specific game title" style={INPUT_STYLE}
                        onFocus={e => (e.target.style.borderColor = 'var(--accent)')} onBlur={e => (e.target.style.borderColor = 'var(--border)')} />
                    </div>
                    <div>
                      <label style={LABEL_STYLE}>Genre *</label>
                      <select required value={form.genre ?? ''} onChange={e => { setField('genre', e.target.value); setField('subgenre', '') }} style={SELECT_STYLE}
                        onFocus={e => (e.target.style.borderColor = 'var(--accent)')} onBlur={e => (e.target.style.borderColor = 'var(--border)')}>
                        <option value="">Select genre</option>
                        {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
                      </select>
                    </div>
                    {subgenreOptions.length > 0 && (
                      <div>
                        <label style={LABEL_STYLE}>Subgenre</label>
                        <select value={form.subgenre ?? ''} onChange={e => setField('subgenre', e.target.value)} style={SELECT_STYLE}
                          onFocus={e => (e.target.style.borderColor = 'var(--accent)')} onBlur={e => (e.target.style.borderColor = 'var(--border)')}>
                          <option value="">Select subgenre</option>
                          {subgenreOptions.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    )}
                    <div>
                      <label style={LABEL_STYLE}>Platform</label>
                      <select value={form.platform ?? ''} onChange={e => setField('platform', e.target.value)} style={SELECT_STYLE}
                        onFocus={e => (e.target.style.borderColor = 'var(--accent)')} onBlur={e => (e.target.style.borderColor = 'var(--border)')}>
                        <option value="">Select platform</option>
                        {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: '0 0 12px' }}>Metrics</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '10px' }}>
                    {METRIC_FIELDS.map(({ key, label, hint }) => (
                      <div key={key}>
                        <label style={LABEL_STYLE}>{label}</label>
                        <input type="number" step="any" value={form[key] ?? ''} onChange={e => setField(key, e.target.value)}
                          placeholder={hint || '—'} style={{ ...INPUT_STYLE, fontFamily: 'var(--font-geist-mono)' }}
                          onFocus={e => (e.target.style.borderColor = 'var(--accent)')} onBlur={e => (e.target.style.borderColor = 'var(--border)')} />
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" style={{ padding: '9px 22px', fontSize: '13px', fontWeight: 600, background: 'var(--accent)', color: '#0d1117', border: '1px solid transparent', borderRadius: '8px', cursor: 'pointer' }}>
                    Run Benchmark →
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  )
}
