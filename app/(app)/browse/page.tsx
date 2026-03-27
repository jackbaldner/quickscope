import BrowseTable from '@/components/BrowseTable'
import { prisma } from '@/lib/db'

export default async function BrowsePage() {
  const records = await prisma.metricRecord.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
  })

  const total = await prisma.metricRecord.count()

  return (
    <div style={{ padding: '32px', maxWidth: '1600px', margin: '0 auto' }}>
      <div style={{ marginBottom: '28px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: 700, letterSpacing: '-0.3px', color: 'var(--text-primary)', margin: '0 0 6px' }}>
          Database
        </h1>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
          {total} records · filtered view updates live
        </p>
      </div>
      <BrowseTable initialRecords={records} />
    </div>
  )
}
