import type { Matchup } from '@/lib/server/contracts'

export type TeamStreakMap = Record<string, string>

/** Outcome for one completed matchup (category H2H win/loss/tie) from a team's perspective. */
export function matchupOutcomeForTeam(m: Matchup, teamId: string): 'W' | 'L' | 'T' | null {
  const { result, home_team, away_team } = m
  if (result === 'TBD') return null
  if (result === 'Tie') return 'T'
  if (result === 'Home') return teamId === home_team ? 'W' : 'L'
  if (result === 'Away') return teamId === away_team ? 'W' : 'L'
  return null
}

/**
 * Current streak per team id (e.g. W3, L2) from snapshot matchup results through `throughWeek`.
 * Walks from the most recent week backward; ties count as T streaks.
 */
export function computeStreaksFromMatchups(
  matchups: Matchup[],
  throughWeek: number,
): TeamStreakMap {
  const byTeam = new Map<string, Array<{ week: number; outcome: 'W' | 'L' | 'T' }>>()

  for (const m of matchups) {
    if (m.week > throughWeek) continue
    for (const teamId of [m.home_team, m.away_team]) {
      const outcome = matchupOutcomeForTeam(m, teamId)
      if (outcome === null) continue
      const rows = byTeam.get(teamId) ?? []
      rows.push({ week: m.week, outcome })
      byTeam.set(teamId, rows)
    }
  }

  const streaks: TeamStreakMap = {}
  for (const [teamId, rows] of Array.from(byTeam.entries())) {
    rows.sort((a, b) => b.week - a.week)
    if (rows.length === 0) {
      streaks[teamId] = ''
      continue
    }
    const kind = rows[0].outcome
    let count = 0
    for (const row of rows) {
      if (row.outcome !== kind) break
      count += 1
    }
    streaks[teamId] = `${kind}${count}`
  }

  return streaks
}

export function pickHottestWinStreak(
  standings: Array<{ team: string; streak?: string }>,
  streaks: TeamStreakMap,
): { team: string; streak: string } | null {
  let best: { team: string; streak: string; len: number } | null = null

  for (const row of standings) {
    const streak = streaks[row.team] ?? row.streak ?? ''
    if (!streak.startsWith('W')) continue
    const len = parseInt(streak.slice(1), 10) || 0
    if (len <= 0) continue
    if (!best || len > best.len) {
      best = { team: row.team, streak, len }
    }
  }

  return best ? { team: best.team, streak: best.streak } : null
}
