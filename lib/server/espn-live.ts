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

type EspnTeam = {
  id: number
  abbrev?: string
}

type EspnLeaguePayload = {
  schedule?: EspnScheduleMatchup[]
  teams?: EspnTeam[]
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

async function fetchEspnWeekPayload(week: number): Promise<EspnLeaguePayload> {
  const config = leagueConfig()
  if (!config) return {}

  const url = new URL(`${ESPN_BASE}/seasons/${config.year}/segments/0/leagues/${config.leagueId}`)
  url.searchParams.append('view', 'mMatchup')
  url.searchParams.append('view', 'mMatchupScore')
  url.searchParams.append('view', 'mTeam')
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

  return (await response.json()) as EspnLeaguePayload
}

function abbrevByTeamId(teams: EspnTeam[] | undefined): Map<number, string> {
  const out = new Map<number, string>()
  for (const team of teams ?? []) {
    const abbrev = team.abbrev?.trim()
    if (abbrev) out.set(team.id, abbrev)
  }
  return out
}

const getLiveEspnMatchupScoresCached = unstable_cache(
  async (week: number): Promise<Record<string, string>> => {
    try {
      const data = await fetchEspnWeekPayload(week)
      const abbrevMap = abbrevByTeamId(data.teams)
      const schedule = (data.schedule ?? []).filter((row) => row.matchupPeriodId === week)
      const out: Record<string, string> = {}

      for (const row of schedule) {
        const homeTeamId = row.home?.teamId
        const awayTeamId = row.away?.teamId
        if (homeTeamId == null || awayTeamId == null) continue

        const score = scoreFromEspnCumulative(row.home?.cumulativeScore, row.away?.cumulativeScore)
        if (!score) continue

        const homeId = String(homeTeamId)
        const awayId = String(awayTeamId)
        out[matchupKey(homeId, awayId)] = score

        const homeAbbrev = abbrevMap.get(homeTeamId)
        const awayAbbrev = abbrevMap.get(awayTeamId)
        if (homeAbbrev && awayAbbrev) {
          out[matchupKey(homeAbbrev, awayAbbrev)] = score
        }
      }

      return out
    } catch {
      return {}
    }
  },
  ['espn-live-matchup-scores-v2', process.env.VERCEL_DEPLOYMENT_ID ?? 'local'],
  { revalidate: 120 },
)

/** Live headline scores keyed by `home|away` using ESPN team id and/or team abbrev. */
export async function getLiveEspnMatchupScores(week: number): Promise<Map<string, string>> {
  const rows = await getLiveEspnMatchupScoresCached(week)
  return new Map(Object.entries(rows))
}
