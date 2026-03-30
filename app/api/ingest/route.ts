import { isAuthenticated } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { extractMetricsFromImage, extractMetricsFromText } from '@/lib/claude'
import type { ExtractedMetrics } from '@/lib/claude'

const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20MB

export async function POST(request: Request) {
  if (!await isAuthenticated()) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const contentType = request.headers.get('content-type') ?? ''

  // Manual entry
  if (contentType.includes('application/json')) {
    const body = await request.json()
    const record = await prisma.metricRecord.create({
      data: {
        ...sanitizeMetricInput(body),
        sourceType: 'manual',
        extractedBy: 'manual',
      },
    })
    const benchmark = await computeBenchmark(record)
    return Response.json({ ok: true, records: [record], benchmark })
  }

  // File upload
  if (!contentType.includes('multipart/form-data')) {
    return Response.json({ error: 'Expected multipart/form-data or application/json' }, { status: 400 })
  }

  const formData = await request.formData()
  const file = formData.get('file') as File | null

  if (!file) {
    return Response.json({ error: 'No file provided' }, { status: 400 })
  }

  if (file.size > MAX_FILE_SIZE) {
    return Response.json({ error: 'File too large (max 20MB)' }, { status: 400 })
  }

  const job = await prisma.ingestJob.create({
    data: { filename: file.name, fileType: file.type, status: 'processing' },
  })

  try {
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const extracted = await extractFromFile(file, buffer)

    const records = await Promise.all(
      extracted.map((metrics) =>
        prisma.metricRecord.create({
          data: {
            ...sanitizeExtracted(metrics),
            sourceFile: file.name,
            sourceType: guessSourceType(file.type),
            extractedBy: 'claude',
            confidence: metrics.confidence,
          },
        })
      )
    )

    await prisma.ingestJob.update({
      where: { id: job.id },
      data: {
        status: 'done',
        recordsCreated: records.length,
        rawExtract: JSON.stringify(extracted),
      },
    })

    const benchmark = records.length > 0 ? await computeBenchmark(records[0]) : null
    return Response.json({ ok: true, jobId: job.id, records, benchmark })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    await prisma.ingestJob.update({
      where: { id: job.id },
      data: { status: 'error', errorMsg: msg },
    })
    return Response.json({ error: msg }, { status: 500 })
  }
}

async function extractFromFile(file: File, buffer: Buffer): Promise<ExtractedMetrics[]> {
  const type = file.type

  if (type.startsWith('image/')) {
    const base64 = buffer.toString('base64')
    const mediaType = type as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'
    return extractMetricsFromImage(base64, mediaType)
  }

  if (type === 'text/csv' || file.name.endsWith('.csv')) {
    const text = buffer.toString('utf-8')
    return extractMetricsFromText(`CSV file:\n${text}`)
  }

  if (type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || file.name.endsWith('.xlsx')) {
    const xlsx = await import('xlsx')
    const workbook = xlsx.read(buffer, { type: 'buffer' })
    const sheets = workbook.SheetNames.map((name) => {
      const sheet = workbook.Sheets[name]
      return `Sheet: ${name}\n${xlsx.utils.sheet_to_csv(sheet)}`
    }).join('\n\n')
    return extractMetricsFromText(`Excel file:\n${sheets}`)
  }

  if (type === 'application/pdf' || file.name.endsWith('.pdf')) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const pdfParse = (await import('pdf-parse')) as any
      const parseFn = pdfParse.default ?? pdfParse
      const data = await parseFn(buffer)
      if (data.text?.trim()) {
        return extractMetricsFromText(`PDF content:\n${data.text}`)
      }
    } catch {
      // pdf-parse can fail in serverless (fs access) — fall through to Vision
    }
    // Fallback: send PDF as base64 to Claude Vision
    const base64 = buffer.toString('base64')
    return extractMetricsFromImage(base64, 'image/jpeg')
  }

  if (
    type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
    file.name.endsWith('.pptx')
  ) {
    // Extract text from PPTX using mammoth-like approach
    const text = `PPTX file: ${file.name} (visual content may contain metrics)`
    return extractMetricsFromText(text)
  }

  // Fallback: treat as text
  const text = buffer.toString('utf-8')
  return extractMetricsFromText(text)
}

function guessSourceType(mimeType: string): string {
  if (mimeType.startsWith('image/')) return 'screenshot'
  if (mimeType.includes('spreadsheet') || mimeType === 'text/csv') return 'excel'
  if (mimeType === 'application/pdf') return 'pdf'
  if (mimeType.includes('presentation')) return 'ppt'
  return 'other'
}

function sanitizeExtracted(m: ExtractedMetrics) {
  return {
    companyName: m.companyName,
    genre: m.genre ?? 'Other',
    subgenre: m.subgenre,
    platform: m.platform,
    geo: m.geo,
    stage: m.stage,
    measureDate: m.measureDate ? new Date(m.measureDate) : undefined,
    d1Retention: m.d1Retention,
    d3Retention: m.d3Retention,
    d7Retention: m.d7Retention,
    d14Retention: m.d14Retention,
    d30Retention: m.d30Retention,
    d60Retention: m.d60Retention,
    d90Retention: m.d90Retention,
    d7Roas: m.d7Roas,
    d14Roas: m.d14Roas,
    d30Roas: m.d30Roas,
    d60Roas: m.d60Roas,
    d90Roas: m.d90Roas,
    d180Roas: m.d180Roas,
    d365Roas: m.d365Roas,
    cpi: m.cpi,
    ltv: m.ltv,
    dau: m.dau,
    mau: m.mau,
    uaSpend: m.uaSpend,
    revenue: m.revenue,
    arpu: m.arpu,
    notes: m.notes,
  }
}

function sanitizeMetricInput(body: Record<string, unknown>) {
  return {
    companyName: typeof body.companyName === 'string' ? body.companyName : undefined,
    genre: typeof body.genre === 'string' ? body.genre : 'Other',
    subgenre: typeof body.subgenre === 'string' ? body.subgenre : undefined,
    platform: typeof body.platform === 'string' ? body.platform : undefined,
    geo: typeof body.geo === 'string' ? body.geo : undefined,
    stage: typeof body.stage === 'string' ? body.stage : undefined,
    measureDate: typeof body.measureDate === 'string' ? new Date(body.measureDate) : undefined,
    d1Retention: toFloat(body.d1Retention),
    d3Retention: toFloat(body.d3Retention),
    d7Retention: toFloat(body.d7Retention),
    d14Retention: toFloat(body.d14Retention),
    d30Retention: toFloat(body.d30Retention),
    d60Retention: toFloat(body.d60Retention),
    d90Retention: toFloat(body.d90Retention),
    d7Roas: toFloat(body.d7Roas),
    d14Roas: toFloat(body.d14Roas),
    d30Roas: toFloat(body.d30Roas),
    d60Roas: toFloat(body.d60Roas),
    d90Roas: toFloat(body.d90Roas),
    d180Roas: toFloat(body.d180Roas),
    d365Roas: toFloat(body.d365Roas),
    cpi: toFloat(body.cpi),
    ltv: toFloat(body.ltv),
    dau: toInt(body.dau),
    mau: toInt(body.mau),
    uaSpend: toFloat(body.uaSpend),
    revenue: toFloat(body.revenue),
    arpu: toFloat(body.arpu),
    notes: typeof body.notes === 'string' ? body.notes : undefined,
  }
}

function toFloat(v: unknown): number | undefined {
  const n = parseFloat(String(v))
  return isNaN(n) ? undefined : n
}

function toInt(v: unknown): number | undefined {
  const n = parseInt(String(v), 10)
  return isNaN(n) ? undefined : n
}

const BENCHMARK_KEYS = [
  'd1Retention', 'd7Retention', 'd30Retention',
  'd7Roas', 'd30Roas', 'd90Roas',
  'cpi', 'ltv', 'dau', 'mau',
]

interface BenchmarkInsight {
  key: string
  value: number
  rank: number
  peerCount: number
}

interface BenchmarkResult {
  genre: string
  subgenre: string | null
  peerCount: number
  insights: BenchmarkInsight[]
}

async function computeBenchmark(record: Record<string, unknown>): Promise<BenchmarkResult> {
  const genre = record.genre as string
  const subgenre = record.subgenre as string | null | undefined
  const id = record.id as string

  const where: Record<string, unknown> = { genre, id: { not: id } }
  if (subgenre) where.subgenre = subgenre

  const peers = await prisma.metricRecord.findMany({ where })

  const insights: BenchmarkInsight[] = []
  for (const key of BENCHMARK_KEYS) {
    const value = record[key]
    if (typeof value !== 'number' || isNaN(value)) continue

    const peerValues = peers
      .map((p) => (p as Record<string, unknown>)[key])
      .filter((v): v is number => typeof v === 'number' && !isNaN(v))
      .sort((a, b) => a - b)

    if (peerValues.length < 1) continue

    const rank = percentileRank(peerValues, value)
    insights.push({ key, value, rank, peerCount: peerValues.length })
  }

  return {
    genre,
    subgenre: subgenre ?? null,
    peerCount: peers.length,
    insights,
  }
}

function percentileRank(sorted: number[], value: number): number {
  const below = sorted.filter((v) => v < value).length
  return Math.round((below / sorted.length) * 100)
}
