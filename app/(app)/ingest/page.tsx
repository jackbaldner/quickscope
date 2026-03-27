import IngestPanel from '@/components/IngestPanel'

export default function IngestPage() {
  return (
    <div style={{ padding: '32px', maxWidth: '860px', margin: '0 auto' }}>
      <div style={{ marginBottom: '28px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: 700, letterSpacing: '-0.3px', color: 'var(--text-primary)', margin: '0 0 6px' }}>
          Ingest Metrics
        </h1>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
          Upload screenshots, decks, or spreadsheets — Claude extracts metrics automatically.
        </p>
      </div>
      <IngestPanel />
    </div>
  )
}
