import 'server-only'

import { unstable_cache } from 'next/cache'

import { pitchingIpRowToOuts } from '@/lib/innings'
import {
  MATCHUP_DATES,
  MATCHUP_ISO_BOUNDS,
  calendarDateInTimeZone,
  getCurrentMatchupWeek,
} from '@/lib/matchupDates'
import { buildCategoryOutcomes } from '@/lib/matchupCategoryOutcome'
import {
  type BattingStatRow,
  type Matchup,
  MATCHUP_CATEGORY_ORDER,
  type MatchupCategoryKey,
  type PitchingStatRow,
  type RosterStatRow,
  type TeamInfo,
  type TeamStanding,
  type WeeklyTeamAggregate,
  WAREHOUSE_CACHE_TAG,
} from '@/lib/server/contracts'
import { getServerSupabase } from '@/lib/server/supabase'
import { getLiveEspnMatchupScores } from '@/lib/server/espn-live'
import { getLatestWebSnapshot } from '@/lib/server/web-data'
import { winnerPerspectiveScore } from '@/lib/matchupScore'

const BATTING_COLUMNS = 'date,espn_id,team_id,team_abbrev,team_name,h,r,hr,tb,rbi,sb,ab,bb'
const PITCHING_COLUMNS = 'date,espn_id,team_id,team_abbrev,team_name,ip,k,qs,w,svhd,er,bb,h'
const ROSTER_COLUMNS = 'date,espn_id,lineup_slot'
const PAGE_SIZE = 1000
const CATEGORY_COUNT = MATCHUP_CATEGORY_ORDER.length

type TeamAccumulator = {
  team: string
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

export type TeamWeeklyForm = {
  team: string
  name: string
  abbrev: string
  rank: number
  record: string
  trendScore: number
  weeks: Array<{
    week: number
    opponent: string
    result: 'W' | 'L' | 'T'
    score: string
    categoryDiff: number
  }>
}

export type MarketPoint = {
  date: string
  label: string
  dayNumber: number
  homeProb: number
  awayProb: number
  homeWins: number
  awayWins: number
  ties: number
  score: string
}

export type MatchupMarket = {
  homeTeam: string
  awayTeam: string
  homeName: string
  awayName: string
  homeAbbrev: string
  awayAbbrev: string
  priorHomeProb: number
  latestHomeProb: number
  latestScore: string
  projectedWinner: string
  totalDays: number
  points: MarketPoint[]
}

export type WeeklyCategoryChart = {
  category: MatchupCategoryKey
  label: string
  lowerIsBetter: boolean
  mean: number
  max: number
  values: Array<{
    team: string
    name: string
    abbrev: string
    value: number
    display: string
    betterThanMean: boolean
  }>
}

export type WeeklyTeamLeaderboardRow = {
  team: string
  name: string
  abbrev: string
  score: number
  categoriesLed: number
  topThree: number
  bestCategories: MatchupCategoryKey[]
}

export type DashboardInsights = {
  week: number
  weekLabel: string
  asOfDate: string
  totalDays: number
  completedDays: number
  weeklyForm: TeamWeeklyForm[]
  marketMatchups: MatchupMarket[]
  categoryCharts: WeeklyCategoryChart[]
  teamLeaderboard: WeeklyTeamLeaderboardRow[]
}

function normalizeKey(value: string | null | undefined): string {
  return (value ?? '').trim().toUpperCase()
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function sigmoid(value: number): number {
  return 1 / (1 + Math.exp(-value))
}

function dateRange(start: string, end: string): string[] {
  const out: string[] = []
  const cursor = new Date(`${start}T00:00:00Z`)
  const stop = new Date(`${end}T00:00:00Z`)
  while (cursor <= stop) {
    out.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return out
}

function shortDateLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`)
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(parsed)
}

function teamLabel(teamId: string, teams: Record<string, TeamInfo>): { name: string; abbrev: string } {
  const team = teams[teamId]
  return {
    name: team?.name ?? teamId,
    abbrev: team?.abbrev ?? teamId,
  }
}

function buildTeamNameMap(teams: Record<string, TeamInfo>): Map<string, string> {
  const out = new Map<string, string>()
  for (const [id, team] of Object.entries(teams)) {
    out.set(normalizeKey(id), id)
    out.set(normalizeKey(team.name), id)
    out.set(normalizeKey(team.name).replace(/\s+/g, ''), id)
    if (team.abbrev) out.set(normalizeKey(team.abbrev), id)
  }
  return out
}

function resolveFantasyTeam(
  row: { team_id?: string | number | null; team_abbrev: string | null; team_name: string | null },
  teamNameMap: Map<string, string>,
): string | null {
  if (row.team_id != null) {
    const id = String(row.team_id).trim()
    if (teamNameMap.has(id)) return teamNameMap.get(id)!
  }

  const byAbbrev = teamNameMap.get(normalizeKey(row.team_abbrev))
  if (byAbbrev) return byAbbrev

  const name = normalizeKey(row.team_name)
  return teamNameMap.get(name) ?? teamNameMap.get(name.replace(/\s+/g, '')) ?? null
}

function makeAccumulator(team: string): TeamAccumulator {
  return {
    team,
    batting: { h: 0, r: 0, hr: 0, tb: 0, rbi: 0, sb: 0, ab: 0, bb: 0 },
    pitching: { ipOuts: 0, k: 0, qs: 0, w: 0, svhd: 0, er: 0, bb: 0, h: 0 },
  }
}

function finalizeAccumulator(acc: TeamAccumulator): { aggregate: WeeklyTeamAggregate; ipOuts: number } {
  const battingOps =
    acc.batting.ab > 0 && acc.batting.ab + acc.batting.bb > 0
      ? (acc.batting.h + acc.batting.bb) / (acc.batting.ab + acc.batting.bb) +
        acc.batting.tb / acc.batting.ab
      : 0

  const realIp = acc.pitching.ipOuts > 0 ? acc.pitching.ipOuts / 3 : 0
  const era = realIp > 0 ? (acc.pitching.er / realIp) * 9 : 999
  const whip = realIp > 0 ? (acc.pitching.bb + acc.pitching.h) / realIp : 999
  const k9 = realIp > 0 ? (acc.pitching.k / realIp) * 9 : 0

  return {
    aggregate: {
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
    },
    ipOuts: acc.pitching.ipOuts,
  }
}

function aggregateTeamStats(
  battingRows: BattingStatRow[],
  pitchingRows: PitchingStatRow[],
  teams: Record<string, TeamInfo>,
): Map<string, { aggregate: WeeklyTeamAggregate; ipOuts: number }> {
  const teamNameMap = buildTeamNameMap(teams)
  const accs = new Map<string, TeamAccumulator>()

  for (const row of battingRows) {
    const team = resolveFantasyTeam(row, teamNameMap)
    if (!team) continue
    const acc = accs.get(team) ?? makeAccumulator(team)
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

  return new Map(Array.from(accs.entries()).map(([team, acc]) => [team, finalizeAccumulator(acc)]))
}

function categoryValue(
  aggregate: WeeklyTeamAggregate | undefined,
  category: MatchupCategoryKey,
): number | null {
  if (!aggregate) return null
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
  }
}

const LOWER_IS_BETTER = new Set<MatchupCategoryKey>(['ERA', 'WHIP'])

function formatCategoryValue(category: MatchupCategoryKey, value: number): string {
  if (category === 'OPS' || category === 'WHIP') return value.toFixed(3)
  if (category === 'ERA' || category === 'K/9') return value.toFixed(2)
  return String(Math.round(value))
}

function buildWeeklyCategoryCharts(
  aggregates: Map<string, { aggregate: WeeklyTeamAggregate; ipOuts: number }>,
  teams: Record<string, TeamInfo>,
  standings: TeamStanding[],
): WeeklyCategoryChart[] {
  return MATCHUP_CATEGORY_ORDER.map((category) => {
    const lowerIsBetter = LOWER_IS_BETTER.has(category)
    const values = standings
      .map((standing) => {
        const row = aggregates.get(standing.team)
        const value = categoryValue(row?.aggregate, category)
        if (value == null || !Number.isFinite(value) || (lowerIsBetter && row?.ipOuts === 0)) return null
        const label = teamLabel(standing.team, teams)
        return {
          team: standing.team,
          name: label.name,
          abbrev: label.abbrev,
          value,
        }
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)

    const mean = values.length > 0 ? values.reduce((sum, row) => sum + row.value, 0) / values.length : 0
    const max = values.length > 0 ? Math.max(...values.map((row) => row.value), 0) : 0
    const sorted = values
      .sort((a, b) => (lowerIsBetter ? a.value - b.value : b.value - a.value))
      .map((row) => ({
        ...row,
        display: formatCategoryValue(category, row.value),
        betterThanMean: lowerIsBetter ? row.value < mean : row.value > mean,
      }))

    return {
      category,
      label: category,
      lowerIsBetter,
      mean: round(mean, category === 'OPS' || category === 'WHIP' ? 3 : 2),
      max: round(max, category === 'OPS' || category === 'WHIP' ? 3 : 2),
      values: sorted,
    }
  })
}

function buildWeeklyTeamLeaderboard(
  charts: WeeklyCategoryChart[],
  teams: Record<string, TeamInfo>,
  standings: TeamStanding[],
): WeeklyTeamLeaderboardRow[] {
  const rows = new Map<string, WeeklyTeamLeaderboardRow>()

  for (const standing of standings) {
    const label = teamLabel(standing.team, teams)
    rows.set(standing.team, {
      team: standing.team,
      name: label.name,
      abbrev: label.abbrev,
      score: 0,
      categoriesLed: 0,
      topThree: 0,
      bestCategories: [],
    })
  }

  for (const chart of charts) {
    chart.values.forEach((value, index) => {
      const row = rows.get(value.team)
      if (!row) return
      row.score += Math.max(1, chart.values.length - index)
      if (index === 0) {
        row.categoriesLed += 1
        row.bestCategories.push(chart.category)
      }
      if (index < 3) row.topThree += 1
    })
  }

  return Array.from(rows.values())
    .map((row) => ({ ...row, score: round(row.score, 1) }))
    .sort((a, b) => b.score - a.score || b.categoriesLed - a.categoriesLed || b.topThree - a.topThree)
}

function scoreAtPoint(
  matchup: Matchup,
  aggregates: Map<string, { aggregate: WeeklyTeamAggregate; ipOuts: number }>,
): { homeWins: number; awayWins: number; ties: number; score: string } {
  const home = aggregates.get(matchup.home_team)
  const away = aggregates.get(matchup.away_team)
  const categories = Object.fromEntries(
    MATCHUP_CATEGORY_ORDER.map((category) => [
      category,
      {
        home: categoryValue(home?.aggregate, category) ?? 0,
        away: categoryValue(away?.aggregate, category) ?? 0,
      },
    ]),
  ) as Matchup['categories']
  const outcomes = buildCategoryOutcomes(categories, home?.ipOuts ?? 0, away?.ipOuts ?? 0)

  let homeWins = 0
  let awayWins = 0
  let ties = 0
  for (const outcome of Object.values(outcomes)) {
    if (outcome === 'home') homeWins += 1
    else if (outcome === 'away') awayWins += 1
    else ties += 1
  }
  return { homeWins, awayWins, ties, score: `${homeWins}-${awayWins}-${ties}` }
}

function scoreFromEspnMatchup(
  matchup: Matchup,
): { homeWins: number; awayWins: number; ties: number; score: string } | null {
  return parseHeadlineScore(matchup.score)
}

function parseHeadlineScore(
  score: string | null | undefined,
): { homeWins: number; awayWins: number; ties: number; score: string } | null {
  if (!score || score === 'TBD' || score === '0-0-0') return null
  const parts = score.split('-').map((part) => Number(part))
  if (parts.length < 2 || parts.some((part) => !Number.isFinite(part))) return null
  const [homeWins, awayWins] = parts
  const ties = parts[2] ?? Math.max(0, CATEGORY_COUNT - homeWins - awayWins)
  return { homeWins, awayWins, ties, score: `${homeWins}-${awayWins}-${ties}` }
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

    if (error) throw new Error(`${table} dashboard query failed: ${error.message}`)
    const chunk = (data ?? []) as T[]
    out.push(...chunk)
    if (chunk.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }

  return out
}

function standingPrior(home: string, away: string, standings: TeamStanding[]): number {
  const byTeam = new Map(standings.map((row) => [row.team, row]))
  const h = byTeam.get(home)
  const a = byTeam.get(away)
  if (!h || !a) return 0.5

  const homeGames = h.wins + h.losses + h.ties
  const awayGames = a.wins + a.losses + a.ties
  const homePct = homeGames > 0 ? (h.wins + h.ties * 0.5) / homeGames : 0.5
  const awayPct = awayGames > 0 ? (a.wins + a.ties * 0.5) / awayGames : 0.5
  const rankEdge = (a.rank - h.rank) * 0.055
  const recordEdge = (homePct - awayPct) * 1.35
  return clamp(sigmoid(recordEdge + rankEdge), 0.25, 0.75)
}

function blendMarketProbability(
  priorHomeProb: number,
  score: { homeWins: number; awayWins: number; ties: number },
  dayNumber: number,
  totalDays: number,
): number {
  const elapsed = clamp(dayNumber / Math.max(totalDays, 1), 0, 1)
  const liveEdge = (score.homeWins - score.awayWins) / CATEGORY_COUNT
  const tieDrag = score.ties / CATEGORY_COUNT
  const priorEdge = priorHomeProb * 2 - 1
  const blendedEdge = priorEdge * (1 - elapsed * 0.72) + liveEdge * (0.45 + elapsed * 1.25)
  return clamp(sigmoid(blendedEdge * (2.05 + elapsed) - tieDrag * 0.18), 0.04, 0.96)
}

function buildWeeklyForm(
  matchups: Matchup[],
  teams: Record<string, TeamInfo>,
  standings: TeamStanding[],
  currentWeek: number,
): TeamWeeklyForm[] {
  const byTeam = new Map<string, TeamWeeklyForm>()
  const standingByTeam = new Map(standings.map((row) => [row.team, row]))

  for (const row of standings) {
    const label = teamLabel(row.team, teams)
    byTeam.set(row.team, {
      team: row.team,
      name: label.name,
      abbrev: label.abbrev,
      rank: row.rank,
      record: `${row.wins}-${row.losses}-${row.ties}`,
      trendScore: 0,
      weeks: [],
    })
  }

  const recent = matchups
    .filter((matchup) => matchup.week <= currentWeek)
    .filter((matchup) => matchup.score && matchup.score !== 'TBD')
    .slice()
    .sort((a, b) => a.week - b.week)

  for (const matchup of recent) {
    const parts = matchup.score.split('-').map((part) => Number(part))
    if (parts.length < 2 || parts.some((part) => Number.isNaN(part))) continue
    const [homeWins, awayWins] = parts
    const tieCount = parts[2] ?? 0
    const homeDiff = homeWins - awayWins
    const awayDiff = awayWins - homeWins
    const homeResult = homeDiff === 0 ? 'T' : homeDiff > 0 ? 'W' : 'L'
    const awayResult = awayDiff === 0 ? 'T' : awayDiff > 0 ? 'W' : 'L'

    const pushWeek = (
      team: string,
      opponent: string,
      result: 'W' | 'L' | 'T',
      score: string,
      categoryDiff: number,
    ) => {
      const form = byTeam.get(team)
      if (!form) return
      form.weeks.push({ week: matchup.week, opponent, result, score, categoryDiff })
      const ageWeight = Math.max(0.35, 1 - (currentWeek - matchup.week) * 0.12)
      form.trendScore += (categoryDiff + (result === 'W' ? 1.5 : result === 'L' ? -1.5 : 0)) * ageWeight
    }

    pushWeek(matchup.home_team, matchup.away_team, homeResult, `${homeWins}-${awayWins}-${tieCount}`, homeDiff)
    pushWeek(matchup.away_team, matchup.home_team, awayResult, `${awayWins}-${homeWins}-${tieCount}`, awayDiff)
  }

  return Array.from(byTeam.values())
    .map((form) => ({
      ...form,
      rank: standingByTeam.get(form.team)?.rank ?? form.rank,
      weeks: form.weeks.slice(-6),
      trendScore: round(form.trendScore, 1),
    }))
    .sort((a, b) => b.trendScore - a.trendScore)
}

function activeRowsThroughDate<T extends { date: string; espn_id: string | number }>(
  rows: T[],
  activeSet: Set<string>,
  date: string,
): T[] {
  return rows.filter((row) => row.date <= date && activeSet.has(`${row.date}_${row.espn_id}`))
}

function hasActiveRowsOnDate<T extends { date: string; espn_id: string | number }>(
  rows: T[],
  activeSet: Set<string>,
  date: string,
): boolean {
  return rows.some((row) => row.date === date && activeSet.has(`${row.date}_${row.espn_id}`))
}

const getDashboardInsightsCached = unstable_cache(
  async (selectedWeek?: number): Promise<DashboardInsights | null> => {
    const snapshot = await getLatestWebSnapshot()
    if (!snapshot) return null

    const { meta, matchups, teams, standings } = snapshot.payload
    const activeWeek = selectedWeek ?? getCurrentMatchupWeek(meta.week)
    const bounds = MATCHUP_ISO_BOUNDS[activeWeek]
    if (!bounds) return null

    const today = calendarDateInTimeZone(new Date())
    const asOfDate = today < bounds.start ? bounds.start : today > bounds.end ? bounds.end : today
    const allDates = dateRange(bounds.start, bounds.end)
    const visibleDates = allDates.filter((date) => date <= asOfDate)

    const [battingRows, pitchingRows, rosterRows] = await Promise.all([
      fetchWindowRows<BattingStatRow>('batting_stats', BATTING_COLUMNS, bounds.start, asOfDate),
      fetchWindowRows<PitchingStatRow>('pitching_stats', PITCHING_COLUMNS, bounds.start, asOfDate),
      fetchWindowRows<RosterStatRow>('rosters', ROSTER_COLUMNS, bounds.start, asOfDate),
    ])

    const activeSet = new Set<string>()
    for (const row of rosterRows) {
      if (row.lineup_slot !== 'BE' && row.lineup_slot !== 'IL') {
        activeSet.add(`${row.date}_${row.espn_id}`)
      }
    }

    const latestActiveBatting = activeRowsThroughDate(battingRows, activeSet, asOfDate)
    const latestActivePitching = activeRowsThroughDate(pitchingRows, activeSet, asOfDate)
    const latestAggregates = aggregateTeamStats(latestActiveBatting, latestActivePitching, teams)
    const categoryCharts = buildWeeklyCategoryCharts(latestAggregates, teams, standings)
    const currentMatchups = matchups.filter((matchup) => matchup.week === activeWeek)
    const liveEspnScores = await getLiveEspnMatchupScores(activeWeek)
    const marketMatchups = currentMatchups.map((matchup) => {
      const priorHomeProb = standingPrior(matchup.home_team, matchup.away_team, standings)
      const liveHeadlineScore =
        parseHeadlineScore(liveEspnScores.get(`${matchup.home_team}|${matchup.away_team}`)) ??
        scoreFromEspnMatchup(matchup)
      let previousHomeProb = priorHomeProb
      const points = visibleDates.map((date, index) => {
        if (index === 0) {
          return {
            date,
            label: shortDateLabel(date),
            dayNumber: 1,
            homeProb: priorHomeProb,
            awayProb: 1 - priorHomeProb,
            homeWins: 0,
            awayWins: 0,
            ties: CATEGORY_COUNT,
            score: `0-0-${CATEGORY_COUNT}`,
          }
        }

        const isLatestPoint = index === visibleDates.length - 1
        const statDate = allDates[index - 1] ?? date
        const activeBatting = activeRowsThroughDate(battingRows, activeSet, statDate)
        const activePitching = activeRowsThroughDate(pitchingRows, activeSet, statDate)
        const aggregates = aggregateTeamStats(activeBatting, activePitching, teams)
        const espnScore = isLatestPoint
          ? liveHeadlineScore ?? scoreFromEspnMatchup(matchup)
          : null
        const score = espnScore ?? scoreAtPoint(matchup, aggregates)
        const hasNewStats =
          espnScore != null ||
          hasActiveRowsOnDate(battingRows, activeSet, statDate) ||
          hasActiveRowsOnDate(pitchingRows, activeSet, statDate)
        const homeProb = hasNewStats
          ? blendMarketProbability(priorHomeProb, score, index + 1, allDates.length)
          : previousHomeProb
        previousHomeProb = homeProb
        return {
          date,
          label: shortDateLabel(date),
          dayNumber: index + 1,
          homeProb,
          awayProb: 1 - homeProb,
          ...score,
        }
      })

      const latest = points[points.length - 1] ?? {
        date: bounds.start,
        label: shortDateLabel(bounds.start),
        dayNumber: 1,
        homeProb: priorHomeProb,
        awayProb: 1 - priorHomeProb,
        homeWins: 0,
        awayWins: 0,
        ties: CATEGORY_COUNT,
        score: `0-0-${CATEGORY_COUNT}`,
      }
      const homeLabel = teamLabel(matchup.home_team, teams)
      const awayLabel = teamLabel(matchup.away_team, teams)
      return {
        homeTeam: matchup.home_team,
        awayTeam: matchup.away_team,
        homeName: homeLabel.name,
        awayName: awayLabel.name,
        homeAbbrev: homeLabel.abbrev,
        awayAbbrev: awayLabel.abbrev,
        priorHomeProb,
        latestHomeProb: latest.homeProb,
        latestScore: liveHeadlineScore
          ? winnerPerspectiveScore(liveHeadlineScore.homeWins, liveHeadlineScore.awayWins, liveHeadlineScore.ties)
          : 'TBD',
        projectedWinner: latest.homeProb >= 0.5 ? homeLabel.abbrev : awayLabel.abbrev,
        totalDays: allDates.length,
        points,
      }
    })

    return {
      week: activeWeek,
      weekLabel: MATCHUP_DATES[activeWeek] ?? `Week ${activeWeek}`,
      asOfDate,
      totalDays: allDates.length,
      completedDays: visibleDates.length,
      weeklyForm: buildWeeklyForm(matchups, teams, standings, activeWeek),
      marketMatchups,
      categoryCharts,
      teamLeaderboard: buildWeeklyTeamLeaderboard(categoryCharts, teams, standings),
    }
  },
  ['dashboard-insights-v10-winner-perspective-score', process.env.VERCEL_DEPLOYMENT_ID ?? 'local'],
  { revalidate: 300, tags: [WAREHOUSE_CACHE_TAG] },
)

export async function getDashboardInsights(selectedWeek?: number): Promise<DashboardInsights | null> {
  return getDashboardInsightsCached(selectedWeek)
}
