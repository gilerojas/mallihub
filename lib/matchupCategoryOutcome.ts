import {
  MATCHUP_CATEGORY_ORDER,
  type Matchup,
  type MatchupCategoryKey,
} from '@/lib/server/contracts'

export type CategoryOutcome = 'home' | 'away' | 'tie'

const LOWER_IS_BETTER = new Set<MatchupCategoryKey>(['ERA', 'WHIP'])

/** Minimum pitching outs for rate categories — mirrors ESPN min-IP ineligibility. */
const MIN_RATE_OUTS = 1

function rateCategoryWinner(
  home: number,
  away: number,
  homeOuts: number,
  awayOuts: number,
): CategoryOutcome {
  const homeQual = homeOuts >= MIN_RATE_OUTS
  const awayQual = awayOuts >= MIN_RATE_OUTS
  if (!homeQual && !awayQual) return 'tie'
  if (!homeQual) return 'away'
  if (!awayQual) return 'home'

  if (Math.abs(home - away) < 1e-9) return 'tie'
  return home < away ? 'home' : 'away'
}

export function resolveCategoryOutcome(
  category: MatchupCategoryKey,
  home: number,
  away: number,
  homeOuts: number,
  awayOuts: number,
): CategoryOutcome {
  if (LOWER_IS_BETTER.has(category)) {
    return rateCategoryWinner(home, away, homeOuts, awayOuts)
  }
  if (Math.abs(home - away) < 1e-9) return 'tie'
  return home > away ? 'home' : 'away'
}

/** Per-category W/L/T from numeric pairs (same rules as warehouse headline recompute). */
export function buildCategoryOutcomes(
  categories: Matchup['categories'],
  homeOuts: number,
  awayOuts: number,
): Partial<Record<MatchupCategoryKey, CategoryOutcome>> {
  const out: Partial<Record<MatchupCategoryKey, CategoryOutcome>> = {}

  for (const category of MATCHUP_CATEGORY_ORDER) {
    const pair = categories[category]
    if (!pair) continue
    const home = typeof pair.home === 'number' ? pair.home : null
    const away = typeof pair.away === 'number' ? pair.away : null
    if (home === null || away === null) continue
    out[category] = resolveCategoryOutcome(category, home, away, homeOuts, awayOuts)
  }

  return out
}

export function scoreFromCategories(
  categories: Matchup['categories'],
  homeOuts: number,
  awayOuts: number,
): {
  score: string
  result: Matchup['result']
} {
  let homeWins = 0
  let awayWins = 0
  let ties = 0

  const outcomes = buildCategoryOutcomes(categories, homeOuts, awayOuts)
  for (const winner of Object.values(outcomes)) {
    if (winner === 'tie') ties += 1
    else if (winner === 'home') homeWins += 1
    else awayWins += 1
  }

  const result: Matchup['result'] =
    homeWins === awayWins ? 'Tie' : homeWins > awayWins ? 'Home' : 'Away'

  return {
    score: `${homeWins}-${awayWins}-${ties}`,
    result,
  }
}
