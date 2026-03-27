export const GENRES = [
  'Puzzle', 'Strategy', 'RPG', 'Casual', 'Sports', 'Shooter',
  'Card/Board', 'Social/Metaverse', 'Casino', 'Other',
] as const

export const SUBGENRES: Record<string, string[]> = {
  Puzzle: ['Match-3', 'Merge-2', 'Word'],
  Strategy: ['4X', 'Tower Defense'],
  RPG: ['Action', 'Turn-Based', 'Idle'],
  Casual: ['Hyper-Casual', 'Simulation'],
}

export const PLATFORMS = ['iOS', 'Android', 'Both'] as const
export const STAGES = ['Soft Launch', 'Global Launch', 'Mature'] as const
export const GEOS = ['US', 'Global', 'Tier 1', 'Europe', 'Asia', 'LATAM'] as const

export const RETENTION_FIELDS = [
  { key: 'd1Retention', label: 'D1' },
  { key: 'd3Retention', label: 'D3' },
  { key: 'd7Retention', label: 'D7' },
  { key: 'd14Retention', label: 'D14' },
  { key: 'd30Retention', label: 'D30' },
  { key: 'd60Retention', label: 'D60' },
  { key: 'd90Retention', label: 'D90' },
] as const

export const ROAS_FIELDS = [
  { key: 'd7Roas', label: 'D7' },
  { key: 'd14Roas', label: 'D14' },
  { key: 'd30Roas', label: 'D30' },
  { key: 'd60Roas', label: 'D60' },
  { key: 'd90Roas', label: 'D90' },
  { key: 'd180Roas', label: 'D180' },
  { key: 'd365Roas', label: 'D365' },
] as const

export type Genre = typeof GENRES[number]
export type Platform = typeof PLATFORMS[number]
export type Stage = typeof STAGES[number]
