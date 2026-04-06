import Anthropic from '@anthropic-ai/sdk'

export const claude = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

function parseJsonResponse(text: string): unknown {
  // Try direct parse
  try { return JSON.parse(text) } catch {}
  // Strip code fences
  const stripped = text.replace(/^```(?:json)?\n?/m, '').replace(/\n?```$/m, '').trim()
  try { return JSON.parse(stripped) } catch {}
  // Find outermost JSON object or array (handles preamble text)
  const objStart = text.indexOf('{')
  const arrStart = text.indexOf('[')
  const start = objStart === -1 ? arrStart : arrStart === -1 ? objStart : Math.min(objStart, arrStart)
  const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'))
  if (start !== -1 && end > start) {
    try { return JSON.parse(text.slice(start, end + 1)) } catch {}
  }
  return null
}

export interface ExtractedMetrics {
  companyName?: string
  gameName?: string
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
- companyName: string (company/studio name if visible)
- gameName: string (the specific game title if visible)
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
  const parsed = parseJsonResponse(text)
  if (!parsed) return []
  return Array.isArray(parsed) ? parsed : [parsed]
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
  const parsed = parseJsonResponse(responseText)
  if (!parsed) return []
  return Array.isArray(parsed) ? parsed : [parsed]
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

const SUBGENRE_DISPLAY = Object.entries(SUBGENRE_OPTIONS)
  .map(([g, subs]) => `${g}: ${subs.join(', ')}`)
  .join(' | ')

const QUERY_SYSTEM = `You are a gaming analytics query parser for Griffin Gaming Partners.
Parse natural language queries into structured filters for a mobile gaming metrics database.

Return JSON with:
- filters: object with optional fields: genre, subgenre, platform, geo, stage, minUaSpend, maxUaSpend, metrics (array of metric names to show)
- explanation: brief description of what the query is asking for

Valid genres: ${GENRE_OPTIONS.join(', ')}
Valid subgenres (use EXACT spelling including hyphens): ${SUBGENRE_DISPLAY}
Valid metrics: d1Retention, d7Retention, d14Retention, d30Retention, d60Retention, d90Retention, d7Roas, d30Roas, d90Roas, cpi, ltv, dau, mau, uaSpend, revenue, arpu

CRITICAL: If the user mentions a specific game genre, include it as the "genre" filter using the exact valid genre name (case-sensitive).
CRITICAL: If the user mentions a subgenre, include it as the "subgenre" filter using the EXACT valid subgenre name with correct hyphenation (e.g. "Merge-2" not "Merge 2", "Match-3" not "Match 3", "Tower Defense" not "Tower-Defense").

Examples:
- "best puzzle D1 retention" → filters: { genre: "Puzzle", metrics: ["d1Retention"] }
- "best merge 2 retention" → filters: { genre: "Puzzle", subgenre: "Merge-2", metrics: ["d1Retention", "d7Retention", "d30Retention"] }
- "match 3 games CPI" → filters: { genre: "Puzzle", subgenre: "Match-3", metrics: ["cpi"] }
- "casual game CPI benchmarks" → filters: { genre: "Casual", metrics: ["cpi"] }
- "top RPG games by LTV" → filters: { genre: "RPG", metrics: ["ltv"] }
- "D30 retention across all games" → filters: { metrics: ["d30Retention"] }

Return valid JSON only.`

const METRIC_DISPLAY: Record<string, string> = {
  d1Retention: 'D1 Retention', d7Retention: 'D7 Retention', d30Retention: 'D30 Retention',
  d7Roas: 'D7 ROAS', d30Roas: 'D30 ROAS', d90Roas: 'D90 ROAS',
  cpi: 'CPI', ltv: 'LTV', dau: 'DAU', mau: 'MAU',
}

function ordinalSuffix(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

export interface BenchmarkComparison {
  key: string
  value: number
  p25: number
  median: number
  p75: number
  rank: number
  peerCount: number
}

export async function generateBenchmarkNarrative(
  companyName: string | null,
  comparisons: BenchmarkComparison[],
  genre: string,
  subgenre: string | null,
  peerCount: number
): Promise<string> {
  const context = subgenre ?? genre
  const subject = companyName ? `${companyName}` : 'This company'
  const lines = comparisons
    .map(c => `${METRIC_DISPLAY[c.key] ?? c.key}: ${c.value} (${ordinalSuffix(c.rank)} percentile; median is ${c.median})`)
    .join('\n')

  const response = await claude.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 300,
    messages: [{
      role: 'user',
      content: `You are a gaming analyst at Griffin Gaming Partners (VC firm). Write 2-3 sentences summarizing how ${subject}'s metrics compare to ${peerCount} ${context} games in the database. Be specific — mention standout strengths and weaknesses by name. Use concise, analytical language suitable for a deal memo.\n\nMetrics:\n${lines}`,
    }],
  })

  return response.content[0].type === 'text' ? response.content[0].text : ''
}

export async function parseNLQuery(query: string): Promise<QueryResult> {
  const response = await claude.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 500,
    system: QUERY_SYSTEM,
    messages: [{ role: 'user', content: query }],
  })

  const text = response.content[0].type === 'text' ? response.content[0].text : '{}'
  const parsed = parseJsonResponse(text) as QueryResult | null
  if (parsed && typeof parsed === 'object' && 'filters' in parsed) {
    return parsed
  }
  return {
    filters: { metrics: [] },
    explanation: query,
  }
}
