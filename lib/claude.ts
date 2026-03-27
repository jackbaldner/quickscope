import Anthropic from '@anthropic-ai/sdk'

export const claude = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

export interface ExtractedMetrics {
  companyName?: string
  genre?: string
  subgenre?: string
  platform?: string
  geo?: string
  stage?: string
  measureDate?: string
  d1Retention?: number
  d3Retention?: number
  d7Retention?: number
  d14Retention?: number
  d30Retention?: number
  d60Retention?: number
  d90Retention?: number
  d7Roas?: number
  d14Roas?: number
  d30Roas?: number
  d60Roas?: number
  d90Roas?: number
  d180Roas?: number
  d365Roas?: number
  cpi?: number
  ltv?: number
  dau?: number
  mau?: number
  uaSpend?: number
  revenue?: number
  arpu?: number
  notes?: string
  confidence?: number
}

const GENRE_OPTIONS = [
  'Puzzle', 'Strategy', 'RPG', 'Casual', 'Sports', 'Shooter', 'Card/Board', 'Social/Metaverse', 'Casino', 'Other'
]

const SUBGENRE_OPTIONS: Record<string, string[]> = {
  Puzzle: ['Match-3', 'Merge-2', 'Word'],
  Strategy: ['4X', 'Tower Defense'],
  RPG: ['Action', 'Turn-Based', 'Idle'],
  Casual: ['Hyper-Casual', 'Simulation'],
}

const EXTRACTION_PROMPT = `You are a gaming industry data analyst. Extract all mobile game performance metrics from the provided image/document.

Return a JSON object with these exact keys (omit any you can't find):
- companyName: string (game or company name if visible)
- genre: one of ${GENRE_OPTIONS.join(', ')}
- subgenre: one of the relevant subgenres
- platform: "iOS", "Android", or "Both"
- geo: geography (e.g. "US", "Global", "Tier 1")
- stage: "Soft Launch", "Global Launch", or "Mature"
- measureDate: ISO date string if a date is visible
- d1Retention, d3Retention, d7Retention, d14Retention, d30Retention, d60Retention, d90Retention: retention as percentages 0-100 (e.g. 45 for 45%)
- d7Roas, d14Roas, d30Roas, d60Roas, d90Roas, d180Roas, d365Roas: ROAS as percentages 0-100+ (e.g. 85 for 85%)
- cpi: cost per install in USD
- ltv: lifetime value in USD
- dau: daily active users (integer)
- mau: monthly active users (integer)
- uaSpend: monthly UA spend in USD
- revenue: monthly revenue in USD
- arpu: average revenue per user in USD
- notes: any other relevant context
- confidence: your confidence 0-1 that you extracted metrics accurately

Only include keys where you found actual data. Return valid JSON only, no markdown.`

export async function extractMetricsFromImage(
  base64Image: string,
  mediaType: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'
): Promise<ExtractedMetrics[]> {
  const response = await claude.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 2000,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: mediaType, data: base64Image },
          },
          { type: 'text', text: EXTRACTION_PROMPT },
        ],
      },
    ],
  })

  const text = response.content[0].type === 'text' ? response.content[0].text : ''
  try {
    const parsed = JSON.parse(text)
    return Array.isArray(parsed) ? parsed : [parsed]
  } catch {
    return []
  }
}

export async function extractMetricsFromText(text: string): Promise<ExtractedMetrics[]> {
  const response = await claude.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 2000,
    messages: [
      {
        role: 'user',
        content: `${EXTRACTION_PROMPT}\n\nDocument content:\n${text}`,
      },
    ],
  })

  const responseText = response.content[0].type === 'text' ? response.content[0].text : ''
  try {
    const parsed = JSON.parse(responseText)
    return Array.isArray(parsed) ? parsed : [parsed]
  } catch {
    return []
  }
}

export interface QueryResult {
  filters: {
    genre?: string
    subgenre?: string
    platform?: string
    geo?: string
    stage?: string
    minUaSpend?: number
    maxUaSpend?: number
    metrics: string[]
  }
  explanation: string
}

const QUERY_SYSTEM = `You are a gaming analytics query parser for Griffin Gaming Partners.
Parse natural language queries into structured filters for a mobile gaming metrics database.

Return JSON with:
- filters: object with optional fields: genre, subgenre, platform, geo, stage, minUaSpend, maxUaSpend, metrics (array of metric names to show)
- explanation: brief description of what the query is asking for

Valid genres: ${GENRE_OPTIONS.join(', ')}
Valid metrics: d1Retention, d7Retention, d30Retention, d7Roas, d30Roas, d90Roas, cpi, ltv, dau, mau, uaSpend, revenue, arpu

Return valid JSON only.`

export async function parseNLQuery(query: string): Promise<QueryResult> {
  const response = await claude.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 500,
    system: QUERY_SYSTEM,
    messages: [{ role: 'user', content: query }],
  })

  const text = response.content[0].type === 'text' ? response.content[0].text : '{}'
  try {
    return JSON.parse(text)
  } catch {
    return {
      filters: { metrics: [] },
      explanation: query,
    }
  }
}
