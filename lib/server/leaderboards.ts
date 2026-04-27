import 'server-only'

import { unstable_cache } from 'next/cache'

import { outsToDecimalIp, pitchingIpRowToOuts } from '@/lib/innings'
import { MATCHUP_ISO_BOUNDS } from '@/lib/matchupDates'
import {
  type BattingStatRow,
  MIN_IP_PITCHING_LEADERS,
  type PitchingStatRow,
  type TopPerformersWeek,
  TOP_N,
  type TopPlayer,
  WAREHOUSE_CACHE_TAG,
} from '@/lib/server/contracts'
import { getServerSupabase } from '@/lib/server/supabase'

const BATTING_COLUMNS = 'espn_id,player_name,team_abbrev,team_name,ab,bb,h,r,hr,tb,rbi,sb'
const PITCHING_COLUMNS = 'espn_id,player_name,team_abbrev,team_name,ip,k,qs,w,svhd,er,bb,h'
const PAGE_SIZE = 1000

function emptyTopPerformersWeek(): TopPerformersWeek {
  return {
    batters: { h: [], r: [], hr: [], tb: [], rbi: [], sb: [], ops: [] },
    pitchers: { k: [], qs: [], w: [], svhd: [], era: [], whip: [], k9: [] },
  }
}

function displayTeam(row: { team_abbrev: string | null; team_name: string | null }) {
  return row.team_abbrev?.trim() || row.team_name?.trim() || ''
}

function topN(entries: TopPlayer[], order: 'desc' | 'asc'): TopPlayer[] {
  const sorted = [...entries].sort((a, b) =>
    order === 'desc' ? b.value - a.value : a.value - b.value,
  )
  return sorted.slice(0, TOP_N)
}

async function fetchWindowRows<T>(
  table: 'batting_stats' | 'pitching_stats',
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
      throw new Error(`${table} leaderboard query failed: ${error.message}`)
    }

    const chunk = (data ?? []) as T[]
    out.push(...chunk)
    if (chunk.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }

  return out
}

function normalizeTopPerformers(data: unknown): TopPerformersWeek {
  const source = (data ?? {}) as Partial<TopPerformersWeek>
  const batters = (source.batters ?? {}) as Partial<TopPerformersWeek['batters']>
  const pitchers = (source.pitchers ?? {}) as Partial<TopPerformersWeek['pitchers']>

  return {
    batters: {
      h: batters.h ?? [],
      r: batters.r ?? [],
      hr: batters.hr ?? [],
      tb: batters.tb ?? [],
      rbi: batters.rbi ?? [],
      sb: batters.sb ?? [],
      ops: batters.ops ?? [],
    },
    pitchers: {
      k: pitchers.k ?? [],
      qs: pitchers.qs ?? [],
      w: pitchers.w ?? [],
      svhd: pitchers.svhd ?? [],
      era: pitchers.era ?? [],
      whip: pitchers.whip ?? [],
      k9: pitchers.k9 ?? [],
    },
  }
}

async function fetchTopPerformersFromRpc(
  start: string,
  end: string,
): Promise<TopPerformersWeek | null> {
  const supabase = getServerSupabase()
  const { data, error } = await supabase.rpc('get_weekly_top_performers', {
    start_date: start,
    end_date: end,
    result_limit: TOP_N,
    min_ip: MIN_IP_PITCHING_LEADERS,
  })

  if (error) {
    const message = error.message.toLowerCase()
    if (
      message.includes('could not find the function') ||
      message.includes('schema cache') ||
      message.includes('not found')
    ) {
      return null
    }
    throw new Error(`get_weekly_top_performers failed: ${error.message}`)
  }

  return normalizeTopPerformers(data)
}

function aggregateTopPerformers(
  batting: BattingStatRow[],
  pitching: PitchingStatRow[],
): TopPerformersWeek {
  const battingByPlayer = new Map<
    string,
    {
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
  >()

  for (const row of batting) {
    const id = String(row.espn_id ?? '')
    if (!id) continue

    let current = battingByPlayer.get(id)
    if (!current) {
      current = {
        name: row.player_name,
        team: displayTeam(row),
        h: 0,
        r: 0,
        hr: 0,
        tb: 0,
        rbi: 0,
        sb: 0,
        bb: 0,
        ab: 0,
      }
      battingByPlayer.set(id, current)
    }

    current.h += row.h ?? 0
    current.r += row.r ?? 0
    current.hr += row.hr ?? 0
    current.tb += row.tb ?? 0
    current.rbi += row.rbi ?? 0
    current.sb += row.sb ?? 0
    current.bb += row.bb ?? 0
    current.ab += row.ab ?? 0
  }

  const pitchingByPlayer = new Map<
    string,
    {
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
  >()

  for (const row of pitching) {
    const id = String(row.espn_id ?? '')
    if (!id) continue

    let current = pitchingByPlayer.get(id)
    if (!current) {
      current = {
        name: row.player_name,
        team: displayTeam(row),
        ipOuts: 0,
        k: 0,
        qs: 0,
        w: 0,
        svhd: 0,
        er: 0,
        bb: 0,
        h: 0,
      }
      pitchingByPlayer.set(id, current)
    }

    current.ipOuts += pitchingIpRowToOuts(row.ip)
    current.k += row.k ?? 0
    current.qs += row.qs ?? 0
    current.w += row.w ?? 0
    current.svhd += row.svhd ?? 0
    current.er += row.er ?? 0
    current.bb += row.bb ?? 0
    current.h += row.h ?? 0
  }

  const batterValues = Array.from(battingByPlayer.values())
  const pitcherValues = Array.from(pitchingByPlayer.values())
  const qualifiedPitchers = pitcherValues.filter(
    (row) => outsToDecimalIp(row.ipOuts) >= MIN_IP_PITCHING_LEADERS,
  )

  return {
    batters: {
      h: topN(batterValues.map((row) => ({ name: row.name, team: row.team, value: row.h })), 'desc'),
      r: topN(batterValues.map((row) => ({ name: row.name, team: row.team, value: row.r })), 'desc'),
      hr: topN(
        batterValues.map((row) => ({ name: row.name, team: row.team, value: row.hr })),
        'desc',
      ),
      tb: topN(
        batterValues.map((row) => ({ name: row.name, team: row.team, value: row.tb })),
        'desc',
      ),
      rbi: topN(
        batterValues.map((row) => ({ name: row.name, team: row.team, value: row.rbi })),
        'desc',
      ),
      sb: topN(
        batterValues.map((row) => ({ name: row.name, team: row.team, value: row.sb })),
        'desc',
      ),
      ops: topN(
        batterValues
          .filter((row) => row.ab > 0 && row.ab + row.bb > 0)
          .map((row) => ({
            name: row.name,
            team: row.team,
            value: Math.round((((row.h + row.bb) / (row.ab + row.bb) + row.tb / row.ab) * 1000)) / 1000,
          })),
        'desc',
      ),
    },
    pitchers: {
      k: topN(pitcherValues.map((row) => ({ name: row.name, team: row.team, value: row.k })), 'desc'),
      qs: topN(
        pitcherValues.map((row) => ({ name: row.name, team: row.team, value: row.qs })),
        'desc',
      ),
      w: topN(pitcherValues.map((row) => ({ name: row.name, team: row.team, value: row.w })), 'desc'),
      svhd: topN(
        pitcherValues.map((row) => ({ name: row.name, team: row.team, value: row.svhd })),
        'desc',
      ),
      era: topN(
        qualifiedPitchers.map((row) => {
          const ip = outsToDecimalIp(row.ipOuts)
          return {
            name: row.name,
            team: row.team,
            value: ip > 0 ? (row.er / ip) * 9 : 999,
          }
        }),
        'asc',
      ),
      whip: topN(
        qualifiedPitchers.map((row) => {
          const ip = outsToDecimalIp(row.ipOuts)
          return {
            name: row.name,
            team: row.team,
            value: ip > 0 ? (row.bb + row.h) / ip : 999,
          }
        }),
        'asc',
      ),
      k9: topN(
        qualifiedPitchers.map((row) => {
          const ip = outsToDecimalIp(row.ipOuts)
          return {
            name: row.name,
            team: row.team,
            value: ip > 0 ? (row.k / ip) * 9 : 0,
          }
        }),
        'desc',
      ),
    },
  }
}

const getTopPerformersCached = unstable_cache(
  async (week: number): Promise<TopPerformersWeek> => {
    const bounds = MATCHUP_ISO_BOUNDS[week]
    if (!bounds) return emptyTopPerformersWeek()

    const rpcData = await fetchTopPerformersFromRpc(bounds.start, bounds.end)
    if (rpcData) {
      return rpcData
    }

    const [batting, pitching] = await Promise.all([
      fetchWindowRows<BattingStatRow>('batting_stats', BATTING_COLUMNS, bounds.start, bounds.end),
      fetchWindowRows<PitchingStatRow>('pitching_stats', PITCHING_COLUMNS, bounds.start, bounds.end),
    ])

    if (batting.length === 0 && pitching.length === 0) {
      return emptyTopPerformersWeek()
    }

    return aggregateTopPerformers(batting, pitching)
  },
  ['top-performers-by-week'],
  { revalidate: 300, tags: [WAREHOUSE_CACHE_TAG] },
)

export async function getTopPerformers(week: number = 1): Promise<TopPerformersWeek> {
  return getTopPerformersCached(week)
}
