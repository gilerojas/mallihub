import 'server-only'

import { unstable_cache } from 'next/cache'

const ESPN_GAME = 'flb'
const ESPN_BASE = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/${ESPN_GAME}`

type EspnCumulativeScore = {
  wins?: number
  losses?: number
  ties?: number
}

type EspnScheduleMatchup = {
  matchupPeriodId?: number
  home?: { teamId?: number; cumulativeScore?: EspnCumulativeScore }
  away?: { teamId?: number; cumulativeScore?: EspnCumulativeScore }
}

function stripEnv(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  if (!trimmed) return undefined
  if (trimmed.length >= 2 && trimmed[0] === trimmed.at(-1) && (trimmed[0] === '"' || trimmed[0] === "'")) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

function leagueConfig(): { leagueId: string; year: number } | null {
  const leagueId = stripEnv(process.env.ESPN_LEAGUE_ID)
  const yearRaw = stripEnv(process.env.LEAGUE_YEAR) ?? String(new Date().getFullYear())
  if (!leagueId || !/^\d+$/.test(leagueId)) return null
  const year = Number(yearRaw)
  if (!Number.isFinite(year)) return null
  return { leagueId, year }
}

function matchupKey(homeTeamId: string, awayTeamId: string): string {
  return `${homeTeamId}|${awayTeamId}`
}

/** Official H2H W-L-T from ESPN `cumulativeScore` (same source as FantasyXII export_web / espn_api). */
export function scoreFromEspnCumulative(
  home: EspnCumulativeScore | undefined,
  away: EspnCumulativeScore | undefined,
): string | null {
  if (!home || !away) return null
  const homeWins = home.wins
  const awayWins = away.wins
  if (homeWins == null || awayWins == null) return null
  const ties = home.ties ?? away.ties ?? 0
  return `${homeWins}-${awayWins}-${ties}`
}

async function fetchEspnMatchupSchedule(week: number): Promise<EspnScheduleMatchup[]> {
  const config = leagueConfig()
  if (!config) return []

  const url = new URL(`${ESPN_BASE}/seasons/${config.year}/segments/0/leagues/${config.leagueId}`)
  url.searchParams.append('view', 'mMatchup')
  url.searchParams.append('view', 'mMatchupScore')
  url.searchParams.set('mMatchupPeriodId', String(week))

  const headers: HeadersInit = { Accept: 'application/json' }
  const espnS2 = stripEnv(process.env.ESPN_S2)
  const swid = stripEnv(process.env.ESPN_SWID)
  if (espnS2 && swid) {
    headers.Cookie = `espn_s2=${espnS2}; SWID=${swid}`
  }

  const response = await fetch(url.toString(), {
    headers,
    cache: 'no-store',
  })
  if (!response.ok) {
    throw new Error(`ESPN mMatchup failed (${response.status})`)
  }

  const data = (await response.json()) as { schedule?: EspnScheduleMatchup[] }
  return (data.schedule ?? []).filter((row) => row.matchupPeriodId === week)
}

const getLiveEspnMatchupScoresCached = unstable_cache(
  async (week: number): Promise<Record<string, string>> => {
    try {
      const schedule = await fetchEspnMatchupSchedule(week)
      const out: Record<string, string> = {}
      for (const row of schedule) {
        const homeTeamId = row.home?.teamId
        const awayTeamId = row.away?.teamId
        if (homeTeamId == null || awayTeamId == null) continue
        const score = scoreFromEspnCumulative(row.home?.cumulativeScore, row.away?.cumulativeScore)
        if (!score) continue
        out[matchupKey(String(homeTeamId), String(awayTeamId))] = score
      }
      return out
    } catch {
      return {}
    }
  },
  ['espn-live-matchup-scores', process.env.VERCEL_DEPLOYMENT_ID ?? 'local'],
  { revalidate: 120 },
)

/** Live headline scores keyed by `homeTeamId|awayTeamId` (ESPN team ids as strings). */
export async function getLiveEspnMatchupScores(week: number): Promise<Map<string, string>> {
  const rows = await getLiveEspnMatchupScoresCached(week)
  return new Map(Object.entries(rows))
}
