/**
 * API scores are home-first: "homeCatWins-awayCatWins-ties".
 * Present as X-Y-Z from the matchup winner's perspective:
 * X = categories won, Y = categories lost, Z = tied (same for both sides).
 */
export function winnerPerspectiveScore(homeWins: number, awayWins: number, ties: number): string {
  if (awayWins > homeWins) return `${awayWins}-${homeWins}-${ties}`
  return `${homeWins}-${awayWins}-${ties}`
}

export function winnerPerspectiveFromHomeFirst(score: string): string | null {
  if (score === 'TBD' || score === '0-0-0') return null
  const parts = score.split('-').map((part) => Number(part))
  if (parts.length < 2 || parts.some((part) => !Number.isFinite(part))) return null
  return winnerPerspectiveScore(parts[0], parts[1], parts[2] ?? 0)
}

export function scoreFromWinnerPerspective(score: string, result: string): string {
  if (score === 'TBD' || score === '0-0-0') return score
  const parts = score.split('-')
  if (parts.length !== 3) return score
  const hw = parseInt(parts[0], 10)
  const aw = parseInt(parts[1], 10)
  const ties = parts[2]
  if (Number.isNaN(hw) || Number.isNaN(aw)) return score
  if (result === 'Away') return `${aw}-${hw}-${ties}`
  return `${hw}-${aw}-${ties}`
}
