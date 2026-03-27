import QueryPanel from '@/components/QueryPanel'

export default function QueryPage() {
  return (
    <div style={{ padding: '32px', maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ marginBottom: '28px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: 700, letterSpacing: '-0.3px', color: 'var(--text-primary)', margin: '0 0 6px' }}>
          Query & Benchmark
        </h1>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
          Natural language or structured filters. Returns P25 / median / P75 with anonymized records.
        </p>
      </div>
      <QueryPanel />
    </div>
  )
}
