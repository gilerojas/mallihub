/**
 * Batter Malliscore — weighted z-scores over H2H batting categories.
 *
 * Mirrors fantasyxii/stats/matchup_mvp.py (PerformanceScore for batters):
 * H, R, HR, TB, RBI, SB, OPS with league-aligned weights. OPS is derived from
 * counting stats (OBP + SLG), not used as the dashboard highlight by itself.
 */

export const MIN_BATTER_PA_MALLISCORE = 12

const BATTER_Z_COLS = ['h', 'r', 'hr', 'tb', 'rbi', 'sb', 'ops'] as const
type BatterZCol = (typeof BATTER_Z_COLS)[number]

const BATTER_WEIGHTS: Record<BatterZCol, number> = {
  h: 1.0,
  r: 1.0,
  hr: 1.2,
  tb: 1.0,
  rbi: 1.0,
  sb: 1.1,
  ops: 1.2,
}

export type BatterMalliscoreInput = {
  name: string
  team: string
  h: number
  r: number
  hr: number
  tb: number
  rbi: number
  sb: number
  bb: number
  ab: number
}

export type BatterMalliscoreRow = BatterMalliscoreInput & {
  pa: number
  ops: number
  malliscore: number
}

/** Sample standard deviation (pandas Series.std default, ddof=1). */
function zscore(values: number[]): number[] {
  const n = values.length
  if (n === 0) return []
  const mu = values.reduce((sum, v) => sum + v, 0) / n
  if (n === 1) return values.map(() => 0)
  const variance = values.reduce((sum, v) => sum + (v - mu) ** 2, 0) / (n - 1)
  const sd = Math.sqrt(variance)
  if (sd === 0 || !Number.isFinite(sd)) return values.map(() => 0)
  return values.map((v) => (v - mu) / sd)
}

function batterOps(row: BatterMalliscoreInput): number {
  const pa = row.ab + row.bb
  if (row.ab <= 0 || pa <= 0) return 0
  const obp = (row.h + row.bb) / pa
  const slg = row.tb / row.ab
  return obp + slg
}

export type MalliscoreOptions = {
  minPa?: number
  minIpOuts?: number
}

/** Score every qualified batter in the window; higher malliscore is better. */
export function scoreBattersMalliscore(
  rows: BatterMalliscoreInput[],
  options?: MalliscoreOptions,
): BatterMalliscoreRow[] {
  const minPa = options?.minPa ?? MIN_BATTER_PA_MALLISCORE
  const qualified = rows
    .map((row) => {
      const pa = row.ab + row.bb
      return { ...row, pa, ops: batterOps(row) }
    })
    .filter((row) => row.pa >= minPa)

  if (qualified.length === 0) return []

  const zByCol: Record<BatterZCol, number[]> = {
    h: zscore(qualified.map((r) => r.h)),
    r: zscore(qualified.map((r) => r.r)),
    hr: zscore(qualified.map((r) => r.hr)),
    tb: zscore(qualified.map((r) => r.tb)),
    rbi: zscore(qualified.map((r) => r.rbi)),
    sb: zscore(qualified.map((r) => r.sb)),
    ops: zscore(qualified.map((r) => r.ops)),
  }

  return qualified.map((row, i) => {
    let malliscore = 0
    for (const col of BATTER_Z_COLS) {
      malliscore += zByCol[col][i] * BATTER_WEIGHTS[col]
    }
    return { ...row, malliscore }
  })
}

/** Display rounding for UI — matches carousel ``PerformanceScore`` (``.2f``). */
export function formatMalliscore(value: number): string {
  return value.toFixed(2)
}

/**
 * Pitcher Malliscore — mirrors fantasyxii/stats/matchup_mvp.py ``score_pitchers``.
 * K, QS, W, K/9, SVHD (higher better); ERA, WHIP (lower better, subtract z).
 */
export const MIN_PITCHER_IP_OUTS_MALLISCORE = 12

const PITCHER_Z_HIGH = ['k', 'qs', 'w', 'k9', 'svhd'] as const
type PitcherZHigh = (typeof PITCHER_Z_HIGH)[number]

const PITCHER_Z_LOW = ['era', 'whip'] as const
type PitcherZLow = (typeof PITCHER_Z_LOW)[number]

const PITCHER_WEIGHTS_HIGH: Record<PitcherZHigh, number> = {
  k: 1.0,
  qs: 1.3,
  w: 1.2,
  k9: 1.0,
  svhd: 1.1,
}

const PITCHER_WEIGHTS_LOW: Record<PitcherZLow, number> = {
  era: 1.2,
  whip: 1.2,
}

export type PitcherMalliscoreInput = {
  name: string
  team: string
  ipOuts: number
  k: number
  qs: number
  w: number
  svhd: number
  er: number
  bb: number
  h: number
}

export type PitcherMalliscoreRow = PitcherMalliscoreInput & {
  ip: number
  era: number
  whip: number
  k9: number
  malliscore: number
}

function median(values: number[]): number {
  const finite = values.filter((v) => Number.isFinite(v))
  if (finite.length === 0) return 0
  const sorted = [...finite].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

function pitcherRates(row: PitcherMalliscoreInput): {
  ip: number
  era: number
  whip: number
  k9: number
} {
  const ip = row.ipOuts / 3
  if (ip <= 0) {
    return { ip: 0, era: Number.NaN, whip: Number.NaN, k9: 0 }
  }
  return {
    ip,
    era: (row.er * 9) / ip,
    whip: (row.bb + row.h) / ip,
    k9: (row.k * 9) / ip,
  }
}

/** Score every qualified pitcher in the window; higher malliscore is better. */
export function scorePitchersMalliscore(
  rows: PitcherMalliscoreInput[],
  options?: MalliscoreOptions,
): PitcherMalliscoreRow[] {
  const minIpOuts = options?.minIpOuts ?? MIN_PITCHER_IP_OUTS_MALLISCORE
  const qualified = rows
    .filter((row) => row.ipOuts >= minIpOuts)
    .map((row) => {
      const rates = pitcherRates(row)
      return { ...row, ...rates }
    })

  if (qualified.length === 0) return []

  const eraMedian = median(qualified.map((r) => r.era))
  const whipMedian = median(qualified.map((r) => r.whip))

  const colValues = {
    k: qualified.map((r) => r.k),
    qs: qualified.map((r) => r.qs),
    w: qualified.map((r) => r.w),
    k9: qualified.map((r) => r.k9),
    svhd: qualified.map((r) => r.svhd),
    era: qualified.map((r) => (Number.isFinite(r.era) ? r.era : eraMedian)),
    whip: qualified.map((r) => (Number.isFinite(r.whip) ? r.whip : whipMedian)),
  }

  const zHigh: Record<PitcherZHigh, number[]> = {
    k: zscore(colValues.k),
    qs: zscore(colValues.qs),
    w: zscore(colValues.w),
    k9: zscore(colValues.k9),
    svhd: zscore(colValues.svhd),
  }
  const zLow: Record<PitcherZLow, number[]> = {
    era: zscore(colValues.era),
    whip: zscore(colValues.whip),
  }

  return qualified.map((row, i) => {
    let malliscore = 0
    for (const col of PITCHER_Z_HIGH) {
      malliscore += zHigh[col][i] * PITCHER_WEIGHTS_HIGH[col]
    }
    for (const col of PITCHER_Z_LOW) {
      malliscore -= zLow[col][i] * PITCHER_WEIGHTS_LOW[col]
    }
    return { ...row, malliscore }
  })
}
