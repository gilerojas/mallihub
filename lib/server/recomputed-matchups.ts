import 'server-only'

import { unstable_cache } from 'next/cache'

import { pitchingIpRowToOuts } from '@/lib/innings'
import { MATCHUP_ISO_BOUNDS } from '@/lib/matchupDates'
import {
  type BattingStatRow,
  type Matchup,
  MATCHUP_CATEGORY_ORDER,
  type MatchupCategoryKey,
  type PitchingStatRow,
  type RosterStatRow,
  type TeamInfo,
  type WeeklyTeamAggregate,
  WAREHOUSE_CACHE_TAG,
} from '@/lib/server/contracts'
import { getServerSupabase } from '@/lib/server/supabase'
import { getLatestWebSnapshot } from '@/lib/server/web-data'

const BATTING_COLUMNS = 'date,espn_id,team_id,team_abbrev,team_name,h,r,hr,tb,rbi,sb,ab,bb'
const PITCHING_COLUMNS = 'date,espn_id,team_id,team_abbrev,team_name,ip,k,qs,w,svhd,er,bb,h'
const ROSTER_COLUMNS = 'date,espn_id,lineup_slot'
const PAGE_SIZE = 1000
const LOWER_IS_BETTER = new Set<MatchupCategoryKey>(['ERA', 'WHIP'])

type TeamAccumulator = {
  team: string
  rowCount: number
  batting: {
    h: number
    r: number
    hr: number
    tb: number
    rbi: number
    sb: number
    ab: number
    bb: number
  }
  pitching: {
    /** Sum of pitching outs across roster rows (integer); never baseball-encoded floats. */
    ipOuts: number
    k: number
    qs: number
    w: number
    svhd: number
    er: number
    bb: number
    h: number
  }
}

function normalizeKey(value: string | null | undefined): string {
  return (value ?? '').trim().toUpperCase()
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function makeAccumulator(team: string): TeamAccumulator {
  return {
    team,
    rowCount: 0,
    batting: { h: 0, r: 0, hr: 0, tb: 0, rbi: 0, sb: 0, ab: 0, bb: 0 },
    pitching: { ipOuts: 0, k: 0, qs: 0, w: 0, svhd: 0, er: 0, bb: 0, h: 0 },
  }
}

function buildTeamNameMap(teams: Record<string, TeamInfo>): Map<string, string> {
  const out = new Map<string, string>()
  for (const [id, team] of Object.entries(teams)) {
    out.set(normalizeKey(id), id)
    out.set(normalizeKey(team.name), id)
    out.set(normalizeKey(team.name).replace(/\s+/g, ''), id)
    if (team.abbrev) {
      out.set(normalizeKey(team.abbrev), id)
    }
  }
  return out
}

function resolveFantasyTeam(
  row: { team_id?: string | number | null; team_abbrev: string | null; team_name: string | null },
  teamNameMap: Map<string, string>,
): string | null {
  // team_id is the most reliable key — it never changes even when teams are renamed
  if (row.team_id != null) {
    const idStr = String(row.team_id).trim()
    if (teamNameMap.has(idStr)) return teamNameMap.get(idStr)!
  }

  const abbrev = normalizeKey(row.team_abbrev)
  if (abbrev) {
    const byAbbrev = teamNameMap.get(abbrev)
    if (byAbbrev) return byAbbrev
  }

  const name = normalizeKey(row.team_name)
  if (!name) return null
  return teamNameMap.get(name) ?? teamNameMap.get(name.replace(/\s+/g, '')) ?? null
}

async function fetchWindowRows<T>(
  table: 'batting_stats' | 'pitching_stats' | 'rosters',
  columns: string,
  start: string,
  end: string,
): Promise<T[]> {
  const supabase = getServerSupabase()
  const out: T[] = []
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .gte('date', start)
      .lte('date', end)
      .range(from, from + PAGE_SIZE - 1)

    if (error) {
      throw new Error(`${table} matchup query failed: ${error.message}`)
    }

    const chunk = (data ?? []) as T[]
    out.push(...chunk)
    if (chunk.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }

  return out
}

function finalizeAccumulator(acc: TeamAccumulator): WeeklyTeamAggregate {
  const battingOps =
    acc.batting.ab > 0 && acc.batting.ab + acc.batting.bb > 0
      ? (acc.batting.h + acc.batting.bb) / (acc.batting.ab + acc.batting.bb) +
        acc.batting.tb / acc.batting.ab
      : 0

  const totalOuts = acc.pitching.ipOuts
  const realIp = totalOuts > 0 ? totalOuts / 3 : 0

  const era = realIp > 0 ? (acc.pitching.er / realIp) * 9 : 999
  const whip = realIp > 0 ? (acc.pitching.bb + acc.pitching.h) / realIp : 999
  const k9 = realIp > 0 ? (acc.pitching.k / realIp) * 9 : 0

  return {
    team: acc.team,
    batting: {
      h: acc.batting.h,
      r: acc.batting.r,
      hr: acc.batting.hr,
      tb: acc.batting.tb,
      rbi: acc.batting.rbi,
      sb: acc.batting.sb,
      ops: round(battingOps, 4),
    },
    pitching: {
      k: acc.pitching.k,
      qs: acc.pitching.qs,
      w: acc.pitching.w,
      svhd: acc.pitching.svhd,
      era: round(era, 3),
      whip: round(whip, 3),
      k9: round(k9, 3),
    },
  }
}

function aggregateWeeklyTeamStats(
  battingRows: BattingStatRow[],
  pitchingRows: PitchingStatRow[],
  teams: Record<string, TeamInfo>,
): Map<string, { aggregate: WeeklyTeamAggregate; rowCount: number }> {
  const teamNameMap = buildTeamNameMap(teams)
  const accs = new Map<string, TeamAccumulator>()

  for (const row of battingRows) {
    const team = resolveFantasyTeam(row, teamNameMap)
    if (!team) continue
    const acc = accs.get(team) ?? makeAccumulator(team)
    acc.rowCount += 1
    acc.batting.h += row.h ?? 0
    acc.batting.r += row.r ?? 0
    acc.batting.hr += row.hr ?? 0
    acc.batting.tb += row.tb ?? 0
    acc.batting.rbi += row.rbi ?? 0
    acc.batting.sb += row.sb ?? 0
    acc.batting.ab += row.ab ?? 0
    acc.batting.bb += row.bb ?? 0
    accs.set(team, acc)
  }

  for (const row of pitchingRows) {
    const team = resolveFantasyTeam(row, teamNameMap)
    if (!team) continue
    const acc = accs.get(team) ?? makeAccumulator(team)
    acc.rowCount += 1

    acc.pitching.ipOuts += pitchingIpRowToOuts(row.ip)

    acc.pitching.k += row.k ?? 0
    acc.pitching.qs += row.qs ?? 0
    acc.pitching.w += row.w ?? 0
    acc.pitching.svhd += row.svhd ?? 0
    acc.pitching.er += row.er ?? 0
    acc.pitching.bb += row.bb ?? 0
    acc.pitching.h += row.h ?? 0
    accs.set(team, acc)
  }

  return new Map(
    Array.from(accs.entries()).map(([team, acc]) => [
      team,
      { aggregate: finalizeAccumulator(acc), rowCount: acc.rowCount },
    ]),
  )
}

function categoryValue(
  aggregate: WeeklyTeamAggregate | undefined,
  category: MatchupCategoryKey,
): number | string {
  if (!aggregate) return '-'

  switch (category) {
    case 'H':
      return aggregate.batting.h
    case 'R':
      return aggregate.batting.r
    case 'HR':
      return aggregate.batting.hr
    case 'TB':
      return aggregate.batting.tb
    case 'RBI':
      return aggregate.batting.rbi
    case 'SB':
      return aggregate.batting.sb
    case 'OPS':
      return aggregate.batting.ops
    case 'K':
      return aggregate.pitching.k
    case 'QS':
      return aggregate.pitching.qs
    case 'W':
      return aggregate.pitching.w
    case 'ERA':
      return aggregate.pitching.era
    case 'WHIP':
      return aggregate.pitching.whip
    case 'K/9':
      return aggregate.pitching.k9
    case 'SVHD':
      return aggregate.pitching.svhd
    default:
      return '-'
  }
}

function buildRecomputedCategories(
  home: WeeklyTeamAggregate | undefined,
  away: WeeklyTeamAggregate | undefined,
  snapshotCategories: Matchup['categories'],
): Matchup['categories'] {
  const orderedKeys = Object.keys(snapshotCategories ?? {}).filter((key): key is MatchupCategoryKey =>
    MATCHUP_CATEGORY_ORDER.includes(key as MatchupCategoryKey),
  )
  const keys = orderedKeys.length > 0 ? orderedKeys : [...MATCHUP_CATEGORY_ORDER]

  return Object.fromEntries(
    keys.map((key) => [
      key,
      {
        home: categoryValue(home, key),
        away: categoryValue(away, key),
      },
    ]),
  )
}

function scoreRecomputedCategories(categories: Matchup['categories']): {
  score: string
  result: Matchup['result']
} {
  let homeWins = 0
  let awayWins = 0
  let ties = 0

  for (const category of MATCHUP_CATEGORY_ORDER) {
    const pair = categories[category]
    if (!pair) continue
    const home = typeof pair.home === 'number' ? pair.home : null
    const away = typeof pair.away === 'number' ? pair.away : null
    if (home === null || away === null) continue

    if (Math.abs(home - away) < 1e-9) {
      ties += 1
      continue
    }

    const lowerWins = LOWER_IS_BETTER.has(category)
    const homeBetter = lowerWins ? home < away : home > away
    if (homeBetter) {
      homeWins += 1
    } else {
      awayWins += 1
    }
  }

  const result: Matchup['result'] =
    homeWins === awayWins ? 'Tie' : homeWins > awayWins ? 'Home' : 'Away'

  return {
    score: `${homeWins}-${awayWins}-${ties}`,
    result,
  }
}

const getRecomputedWeekMatchupsCached = unstable_cache(
  async (week: number): Promise<Matchup[]> => {
    const snapshot = await getLatestWebSnapshot()
    if (!snapshot) return []

    const scheduled = snapshot.payload.matchups.filter((matchup) => matchup.week === week)
    if (scheduled.length === 0) return []

    const bounds = MATCHUP_ISO_BOUNDS[week]
    if (!bounds) return scheduled

    const [battingRows, pitchingRows, rosterRows] = await Promise.all([
      fetchWindowRows<BattingStatRow>('batting_stats', BATTING_COLUMNS, bounds.start, bounds.end),
      fetchWindowRows<PitchingStatRow>('pitching_stats', PITCHING_COLUMNS, bounds.start, bounds.end),
      fetchWindowRows<RosterStatRow>('rosters', ROSTER_COLUMNS, bounds.start, bounds.end),
    ])

    if (battingRows.length === 0 && pitchingRows.length === 0) {
      return scheduled
    }

    const activeSet = new Set<string>()
    for (const row of rosterRows) {
      if (row.lineup_slot !== 'BE' && row.lineup_slot !== 'IL') {
        activeSet.add(`${row.date}_${row.espn_id}`)
      }
    }

    const activeBattingRows = battingRows.filter((r) => activeSet.has(`${r.date}_${r.espn_id}`))
    const activePitchingRows = pitchingRows.filter((r) => activeSet.has(`${r.date}_${r.espn_id}`))

    const aggregates = aggregateWeeklyTeamStats(
      activeBattingRows,
      activePitchingRows,
      snapshot.payload.teams,
    )

    return scheduled.map((matchup) => {
      const home = aggregates.get(matchup.home_team)
      const away = aggregates.get(matchup.away_team)

      if (!home && !away) {
        return matchup
      }

      const categories = buildRecomputedCategories(
        home?.aggregate,
        away?.aggregate,
        matchup.categories,
      )
      const { score, result } = scoreRecomputedCategories(categories)

      return {
        ...matchup,
        score,
        result,
        categories,
      }
    })
  },
  [
    'recomputed-matchups-week',
    // Bump when matchup math changes so local `.next` fetch cache is not reused forever.
    'ip-outs-v2',
    process.env.VERCEL_DEPLOYMENT_ID ?? 'local',
  ],
  { revalidate: 300, tags: [WAREHOUSE_CACHE_TAG] },
)

export async function getRecomputedMatchupsForWeek(week: number): Promise<Matchup[]> {
  return getRecomputedWeekMatchupsCached(week)
}
