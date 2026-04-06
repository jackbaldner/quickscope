import { isAuthenticated } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { parseNLQuery } from '@/lib/claude'

export async function POST(request: Request) {
  if (!await isAuthenticated()) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json()
  const { query, filters: rawFilters } = body

  // Parse NL query if provided
  let filters = rawFilters ?? {}
  let explanation = ''

  if (query) {
    const parsed = await parseNLQuery(query)
    filters = { ...filters, ...parsed.filters }
    explanation = parsed.explanation
  }

  // Build Prisma where clause
  const where: Record<string, unknown> = {}
  if (filters.genre) where.genre = filters.genre
  if (filters.platform) where.platform = filters.platform
  if (filters.geo) where.geo = filters.geo
  if (filters.stage) where.stage = filters.stage
  if (filters.minUaSpend || filters.maxUaSpend) {
    where.uaSpend = {
      ...(filters.minUaSpend ? { gte: filters.minUaSpend } : {}),
      ...(filters.maxUaSpend ? { lte: filters.maxUaSpend } : {}),
    }
  }

  // Subgenre filtering done in JS for reliable fuzzy matching across DB adapters.
  // Normalise by lowercasing and replacing hyphens/underscores with spaces so
  // "Merge 2", "merge-2", and "Merge-2" all match the stored value "Merge-2".
  const normalize = (s: string) => s.toLowerCase().replace(/[-_]/g, ' ').trim()

  let records = await prisma.metricRecord.findMany({
    where,
    orderBy: { createdAt: 'desc' },
  })

  if (filters.subgenre) {
    const needle = normalize(filters.subgenre)
    const filtered = records.filter(
      (r) => r.subgenre && normalize(r.subgenre).includes(needle)
    )
    if (filtered.length > 0) {
      records = filtered
    } else {
      explanation += ` (no subgenre match for "${filters.subgenre}", showing all ${filters.genre ?? ''} results)`
    }
  }

  // Compute percentile stats for requested metrics
  const metricKeys = filters.metrics?.length
    ? filters.metrics
    : getDefaultMetrics(filters)

  const stats = computeStats(records, metricKeys)

  // Anonymize company names
  const anonymized = records.map((r, i) => ({
    ...r,
    companyName: `Company ${String.fromCharCode(65 + (i % 26))}`,
    companySlug: undefined,
  }))

  return Response.json({
    explanation,
    filters,
    count: records.length,
    stats,
    records: anonymized,
  })
}

function getDefaultMetrics(filters: Record<string, unknown>): string[] {
  return [
    'd1Retention', 'd7Retention', 'd30Retention',
    'd7Roas', 'd30Roas',
    'cpi', 'ltv',
  ]
}

function computeStats(records: Record<string, unknown>[], keys: string[]) {
  const stats: Record<string, { median: number; p25: number; p75: number; count: number } | null> = {}

  for (const key of keys) {
    const values = records
      .map((r) => r[key])
      .filter((v): v is number => typeof v === 'number' && !isNaN(v))
      .sort((a, b) => a - b)

    if (values.length === 0) {
      stats[key] = null
      continue
    }

    stats[key] = {
      median: percentile(values, 0.5),
      p25: percentile(values, 0.25),
      p75: percentile(values, 0.75),
      count: values.length,
    }
  }

  return stats
}

function percentile(sorted: number[], p: number): number {
  const idx = p * (sorted.length - 1)
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  if (lo === hi) return sorted[lo]
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo)
}
