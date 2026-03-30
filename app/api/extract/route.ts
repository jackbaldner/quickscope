import { isAuthenticated } from '@/lib/auth'
import { extractMetricsFromImage, extractMetricsFromText } from '@/lib/claude'
import type { ExtractedMetrics } from '@/lib/claude'

const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20MB

export async function POST(request: Request) {
  if (!await isAuthenticated()) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const contentType = request.headers.get('content-type') ?? ''
  if (!contentType.includes('multipart/form-data')) {
    return Response.json({ error: 'Expected multipart/form-data' }, { status: 400 })
  }

  const formData = await request.formData()
  const file = formData.get('file') as File | null

  if (!file) {
    return Response.json({ error: 'No file provided' }, { status: 400 })
  }

  if (file.size > MAX_FILE_SIZE) {
    return Response.json({ error: 'File too large — max 20MB' }, { status: 400 })
  }

  const ext = file.name.toLowerCase().split('.').pop() ?? ''
  const supported = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'csv', 'xlsx', 'pdf', 'pptx']
  if (!file.type.startsWith('image/') && !supported.includes(ext)) {
    return Response.json({
      error: `Unsupported file type (.${ext}). Use: PNG, JPG, XLSX, CSV, PDF, or PPTX`,
    }, { status: 400 })
  }

  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  try {
    const metrics = await extractFromFile(file, buffer)
    return Response.json({ ok: true, metrics })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Extraction failed'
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
    return extractMetricsFromText(`CSV file:\n${buffer.toString('utf-8')}`)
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
    return extractMetricsFromText(`PPTX file: ${file.name} (visual content may contain metrics)`)
  }

  return extractMetricsFromText(buffer.toString('utf-8'))
}
