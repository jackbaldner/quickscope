import { isAuthenticated } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { generateBenchmarkNarrative } from '@/lib/claude'
import type { BenchmarkComparison } from '@/lib/claude'

const BENCHMARK_KEYS = [
  'd1Retention', 'd7Retention', 'd30Retention',
  'd7Roas', 'd30Roas', 'd90Roas',
  'cpi', 'ltv', 'dau', 'mau',
]

export async function POST(request: Request) {
  if (!await isAuthenticated()) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json()
  const { metrics, genre, subgenre, companyName } = body

  if (!genre) {
    return Response.json({ error: 'genre is required' }, { status: 400 })
  }

  // Fetch peers from DB
  const where: Record<string, unknown> = { genre }
  if (subgenre) where.subgenre = subgenre
  const peers = await prisma.metricRecord.findMany({ where })

  // Compute per-metric comparisons
  const comparisons: BenchmarkComparison[] = []
  for (const key of BENCHMARK_KEYS) {
    const value = metrics[key]
    if (typeof value !== 'number' || isNaN(value)) continue

    const peerValues = peers
      .map(p => (p as Record<string, unknown>)[key])
      .filter((v): v is number => typeof v === 'number' && !isNaN(v))
      .sort((a, b) => a - b)

    if (peerValues.length === 0) continue

    comparisons.push({
      key,
      value,
      p25: pctile(peerValues, 0.25),
      median: pctile(peerValues, 0.5),
      p75: pctile(peerValues, 0.75),
      rank: pctileRank(peerValues, value),
      peerCount: peerValues.length,
    })
  }

  // Generate narrative via Claude
  let narrative = ''
  if (peers.length === 0) {
    narrative = `No ${subgenre ?? genre} games in the database yet — this would be the first entry. Add some comparables via Input Metrics first.`
  } else if (comparisons.length === 0) {
    narrative = `Found ${peers.length} ${subgenre ?? genre} game${peers.length !== 1 ? 's' : ''} in the database, but none share the same metrics as this company. Try entering more metrics.`
  } else {
    narrative = await generateBenchmarkNarrative(
      companyName ?? null,
      comparisons,
      genre,
      subgenre ?? null,
      peers.length
    )
  }

  return Response.json({
    narrative,
    comparisons,
    peerCount: peers.length,
    genre,
    subgenre: subgenre ?? null,
  })
}

function pctile(sorted: number[], p: number): number {
  const idx = p * (sorted.length - 1)
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  if (lo === hi) return sorted[lo]
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo)
}

function pctileRank(sorted: number[], value: number): number {
  const below = sorted.filter(v => v < value).length
  return Math.round((below / sorted.length) * 100)
}
