import 'server-only'

import { unstable_cache } from 'next/cache'

import {
  formatMalliscore,
  MIN_BATTER_PA_MALLISCORE,
  MIN_PITCHER_IP_OUTS_MALLISCORE,
  type MalliscoreOptions,
  scoreBattersMalliscore,
  scorePitchersMalliscore,
  type BatterMalliscoreInput,
  type PitcherMalliscoreInput,
} from '@/lib/malliscore'
import { outsToDecimalIp, pitchingIpRowToOuts } from '@/lib/innings'
import { isMatchupWeekOngoing, MATCHUP_ISO_BOUNDS } from '@/lib/matchupDates'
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
import { getLatestWebSnapshot } from '@/lib/server/web-data'

const BATTING_COLUMNS =
  'mlb_id,espn_id,player_name,team_abbrev,team_name,mlb_team,ab,bb,h,r,hr,tb,rbi,sb'
const PITCHING_COLUMNS =
  'mlb_id,espn_id,player_name,team_abbrev,team_name,mlb_team,ip,k,qs,w,svhd,er,bb,h'
const PAGE_SIZE = 1000

function malliscoreOptionsForWeek(week: number): MalliscoreOptions {
  if (isMatchupWeekOngoing(week)) {
    return { minPa: 1, minIpOuts: 1 }
  }
  return {
    minPa: MIN_BATTER_PA_MALLISCORE,
    minIpOuts: MIN_PITCHER_IP_OUTS_MALLISCORE,
  }
}

const seasonMalliscoreOptions: MalliscoreOptions = {
  minPa: MIN_BATTER_PA_MALLISCORE,
  minIpOuts: MIN_PITCHER_IP_OUTS_MALLISCORE,
}

function seasonWindowBounds(throughWeek: number): { start: string; end: string } | null {
  const seasonStart = MATCHUP_ISO_BOUNDS[1]?.start
  const weekBounds = MATCHUP_ISO_BOUNDS[throughWeek]
  if (!seasonStart || !weekBounds) return null
  const window = effectiveWindowBounds(weekBounds)
  return { start: seasonStart, end: window.end }
}

function emptyTopPerformersWeek(): TopPerformersWeek {
  return {
    batters: { h: [], r: [], hr: [], tb: [], rbi: [], sb: [], ops: [], malliscore: [] },
    pitchers: { k: [], qs: [], w: [], svhd: [], era: [], whip: [], k9: [], malliscore: [] },
  }
}

function batterMalliscoreLeaders(
  batterValues: Array<{
    name: string
    team: string
    mlbTeam?: string
    h: number
    r: number
    hr: number
    tb: number
    rbi: number
    sb: number
    bb: number
    ab: number
  }>,
  malliscoreOptions: MalliscoreOptions,
): TopPlayer[] {
  const inputs: BatterMalliscoreInput[] = batterValues.map((row) => ({
    name: row.name,
    team: row.team,
    h: row.h,
    r: row.r,
    hr: row.hr,
    tb: row.tb,
    rbi: row.rbi,
    sb: row.sb,
    bb: row.bb,
    ab: row.ab,
  }))
  const scored = scoreBattersMalliscore(inputs, malliscoreOptions)
  return topN(
    scored.map((row) => {
      const source = batterValues.find((v) => v.name === row.name && v.team === row.team)
      return toTopPlayer({
        name: row.name,
        team: row.team,
        mlbTeam: source?.mlbTeam,
        value: Number(formatMalliscore(row.malliscore)),
      })
    }),
    'desc',
  )
}

function battingMalliscoreFromRows(
  batting: BattingStatRow[],
  malliscoreOptions: MalliscoreOptions,
): TopPlayer[] {
  const battingByPlayer = new Map<
    string,
    {
      name: string
      team: string
      mlbTeam: string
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
    const id = batterPlayerKey(row)
    if (!id) continue

    let current = battingByPlayer.get(id)
    if (!current) {
      current = {
        name: row.player_name,
        team: displayTeam(row),
        mlbTeam: displayMlbTeam(row),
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

    const mlbTeam = displayMlbTeam(row)
    if (mlbTeam) current.mlbTeam = mlbTeam

    current.h += row.h ?? 0
    current.r += row.r ?? 0
    current.hr += row.hr ?? 0
    current.tb += row.tb ?? 0
    current.rbi += row.rbi ?? 0
    current.sb += row.sb ?? 0
    current.bb += row.bb ?? 0
    current.ab += row.ab ?? 0
  }

  return batterMalliscoreLeaders(Array.from(battingByPlayer.values()), malliscoreOptions)
}

function enrichBattersMalliscore(
  data: TopPerformersWeek,
  batting: BattingStatRow[],
  malliscoreOptions: MalliscoreOptions,
): TopPerformersWeek {
  if (batting.length === 0) return data
  return {
    ...data,
    batters: {
      ...data.batters,
      malliscore: battingMalliscoreFromRows(batting, malliscoreOptions),
    },
  }
}

function pitcherMalliscoreLeaders(
  pitcherValues: Array<{
    name: string
    team: string
    mlbTeam?: string
    ipOuts: number
    k: number
    qs: number
    w: number
    svhd: number
    er: number
    bb: number
    h: number
  }>,
  malliscoreOptions: MalliscoreOptions,
): TopPlayer[] {
  const inputs: PitcherMalliscoreInput[] = pitcherValues.map((row) => ({
    name: row.name,
    team: row.team,
    ipOuts: row.ipOuts,
    k: row.k,
    qs: row.qs,
    w: row.w,
    svhd: row.svhd,
    er: row.er,
    bb: row.bb,
    h: row.h,
  }))
  const scored = scorePitchersMalliscore(inputs, malliscoreOptions)
  return topN(
    scored.map((row) => {
      const source = pitcherValues.find((v) => v.name === row.name && v.team === row.team)
      return toTopPlayer({
        name: row.name,
        team: row.team,
        mlbTeam: source?.mlbTeam,
        value: Number(formatMalliscore(row.malliscore)),
      })
    }),
    'desc',
  )
}

function pitchingMalliscoreFromRows(
  pitching: PitchingStatRow[],
  malliscoreOptions: MalliscoreOptions,
): TopPlayer[] {
  const pitchingByPlayer = new Map<
    string,
    {
      name: string
      team: string
      mlbTeam: string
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
    const id = pitcherPlayerKey(row)
    if (!id) continue

    let current = pitchingByPlayer.get(id)
    if (!current) {
      current = {
        name: row.player_name,
        team: displayTeam(row),
        mlbTeam: displayMlbTeam(row),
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

    const mlbTeam = displayMlbTeam(row)
    if (mlbTeam) current.mlbTeam = mlbTeam

    current.ipOuts += pitchingIpRowToOuts(row.ip)
    current.k += row.k ?? 0
    current.qs += row.qs ?? 0
    current.w += row.w ?? 0
    current.svhd += row.svhd ?? 0
    current.er += row.er ?? 0
    current.bb += row.bb ?? 0
    current.h += row.h ?? 0
  }

  return pitcherMalliscoreLeaders(Array.from(pitchingByPlayer.values()), malliscoreOptions)
}

function enrichPitchersMalliscore(
  data: TopPerformersWeek,
  pitching: PitchingStatRow[],
  malliscoreOptions: MalliscoreOptions,
): TopPerformersWeek {
  if (pitching.length === 0) return data
  return {
    ...data,
    pitchers: {
      ...data.pitchers,
      malliscore: pitchingMalliscoreFromRows(pitching, malliscoreOptions),
    },
  }
}

function displayTeam(row: { team_abbrev: string | null; team_name: string | null }) {
  return row.team_abbrev?.trim() || row.team_name?.trim() || ''
}

function displayMlbTeam(row: { mlb_team?: string | number | null }): string {
  const raw = row.mlb_team
  if (raw == null || raw === '') return ''
  return String(raw).trim()
}

function playerLeaderKey(name: string, fantasyTeam: string): string {
  return `${name.trim()}|${fantasyTeam.trim()}`
}

function buildMlbTeamLookup(
  batting: BattingStatRow[],
  pitching: PitchingStatRow[],
): Map<string, string> {
  const lookup = new Map<string, string>()
  const add = (name: string, fantasyTeam: string, mlbTeam: string) => {
    if (!mlbTeam) return
    const key = playerLeaderKey(name, fantasyTeam)
    lookup.set(key, mlbTeam)
  }

  for (const row of batting) {
    add(row.player_name, displayTeam(row), displayMlbTeam(row))
  }
  for (const row of pitching) {
    add(row.player_name, displayTeam(row), displayMlbTeam(row))
  }
  return lookup
}

function withMlbTeam(player: TopPlayer, lookup: Map<string, string>): TopPlayer {
  const mlbTeam = lookup.get(playerLeaderKey(player.name, player.team))
  if (!mlbTeam) return player
  return { ...player, mlbTeam }
}

function enrichTopPerformersMlbTeams(
  data: TopPerformersWeek,
  batting: BattingStatRow[],
  pitching: PitchingStatRow[],
): TopPerformersWeek {
  const lookup = buildMlbTeamLookup(batting, pitching)
  if (lookup.size === 0) return data

  const mapList = (list: TopPlayer[]) => list.map((p) => withMlbTeam(p, lookup))

  return {
    batters: {
      h: mapList(data.batters.h),
      r: mapList(data.batters.r),
      hr: mapList(data.batters.hr),
      tb: mapList(data.batters.tb),
      rbi: mapList(data.batters.rbi),
      sb: mapList(data.batters.sb),
      ops: mapList(data.batters.ops),
      malliscore: mapList(data.batters.malliscore),
    },
    pitchers: {
      k: mapList(data.pitchers.k),
      qs: mapList(data.pitchers.qs),
      w: mapList(data.pitchers.w),
      svhd: mapList(data.pitchers.svhd),
      era: mapList(data.pitchers.era),
      whip: mapList(data.pitchers.whip),
      k9: mapList(data.pitchers.k9),
      malliscore: mapList(data.pitchers.malliscore),
    },
  }
}

function toTopPlayer(row: {
  name: string
  team: string
  mlbTeam?: string
  value: number
}): TopPlayer {
  const player: TopPlayer = { name: row.name, team: row.team, value: row.value }
  if (row.mlbTeam) player.mlbTeam = row.mlbTeam
  return player
}

/** Cap window end at today (UTC date) — same as carousel ``dates_inclusive``. */
function effectiveWindowBounds(bounds: { start: string; end: string }): { start: string; end: string } {
  const today = new Date().toISOString().slice(0, 10)
  return { start: bounds.start, end: bounds.end > today ? today : bounds.end }
}

/** Group key aligned with ``matchup_mvp.aggregate_batters`` (mlb_id, else espn_id). */
function batterPlayerKey(row: BattingStatRow): string {
  const mlb = String(row.mlb_id ?? '').trim()
  if (mlb) return `mlb:${mlb}`
  const espn = String(row.espn_id ?? '').trim()
  return espn ? `espn:${espn}` : ''
}

function pitcherPlayerKey(row: PitchingStatRow): string {
  const mlb = String(row.mlb_id ?? '').trim()
  if (mlb) return `mlb:${mlb}`
  const espn = String(row.espn_id ?? '').trim()
  return espn ? `espn:${espn}` : ''
}

type SnapshotMalliscoreWeek = {
  batters: TopPlayer[] | null
  pitchers: TopPlayer[] | null
}

async function snapshotMalliscoreForWeek(week: number): Promise<SnapshotMalliscoreWeek> {
  const snapshot = await getLatestWebSnapshot()
  const weekData = snapshot?.payload?.topPerformers?.[String(week)]
  const batters = weekData?.batters?.malliscore
  const pitchers = weekData?.pitchers?.malliscore
  return {
    batters: batters?.length ? batters : null,
    pitchers: pitchers?.length ? pitchers : null,
  }
}

function applySnapshotMalliscore(
  data: TopPerformersWeek,
  fromSnapshot: SnapshotMalliscoreWeek,
): TopPerformersWeek {
  let out = data
  if (fromSnapshot.batters?.length) {
    out = { ...out, batters: { ...out.batters, malliscore: fromSnapshot.batters } }
  }
  if (fromSnapshot.pitchers?.length) {
    out = { ...out, pitchers: { ...out.pitchers, malliscore: fromSnapshot.pitchers } }
  }
  return out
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
      malliscore: batters.malliscore ?? [],
    },
    pitchers: {
      k: pitchers.k ?? [],
      qs: pitchers.qs ?? [],
      w: pitchers.w ?? [],
      svhd: pitchers.svhd ?? [],
      era: pitchers.era ?? [],
      whip: pitchers.whip ?? [],
      k9: pitchers.k9 ?? [],
      malliscore: pitchers.malliscore ?? [],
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
  malliscoreOptions: MalliscoreOptions,
): TopPerformersWeek {
  const battingByPlayer = new Map<
    string,
    {
      name: string
      team: string
      mlbTeam: string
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
    const id = batterPlayerKey(row)
    if (!id) continue

    let current = battingByPlayer.get(id)
    if (!current) {
      current = {
        name: row.player_name,
        team: displayTeam(row),
        mlbTeam: displayMlbTeam(row),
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

    const mlbTeam = displayMlbTeam(row)
    if (mlbTeam) current.mlbTeam = mlbTeam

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
      mlbTeam: string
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
    const id = pitcherPlayerKey(row)
    if (!id) continue

    let current = pitchingByPlayer.get(id)
    if (!current) {
      current = {
        name: row.player_name,
        team: displayTeam(row),
        mlbTeam: displayMlbTeam(row),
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

    const mlbTeam = displayMlbTeam(row)
    if (mlbTeam) current.mlbTeam = mlbTeam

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
  const batterMalliscore = batterMalliscoreLeaders(batterValues, malliscoreOptions)
  const pitcherValues = Array.from(pitchingByPlayer.values())
  const pitcherMalliscore = pitcherMalliscoreLeaders(pitcherValues, malliscoreOptions)
  const qualifiedPitchers = pitcherValues.filter(
    (row) => outsToDecimalIp(row.ipOuts) >= MIN_IP_PITCHING_LEADERS,
  )

  return {
    batters: {
      h: topN(
        batterValues.map((row) =>
          toTopPlayer({ name: row.name, team: row.team, mlbTeam: row.mlbTeam, value: row.h }),
        ),
        'desc',
      ),
      r: topN(
        batterValues.map((row) =>
          toTopPlayer({ name: row.name, team: row.team, mlbTeam: row.mlbTeam, value: row.r }),
        ),
        'desc',
      ),
      hr: topN(
        batterValues.map((row) =>
          toTopPlayer({ name: row.name, team: row.team, mlbTeam: row.mlbTeam, value: row.hr }),
        ),
        'desc',
      ),
      tb: topN(
        batterValues.map((row) =>
          toTopPlayer({ name: row.name, team: row.team, mlbTeam: row.mlbTeam, value: row.tb }),
        ),
        'desc',
      ),
      rbi: topN(
        batterValues.map((row) =>
          toTopPlayer({ name: row.name, team: row.team, mlbTeam: row.mlbTeam, value: row.rbi }),
        ),
        'desc',
      ),
      sb: topN(
        batterValues.map((row) =>
          toTopPlayer({ name: row.name, team: row.team, mlbTeam: row.mlbTeam, value: row.sb }),
        ),
        'desc',
      ),
      ops: topN(
        batterValues
          .filter((row) => row.ab > 0 && row.ab + row.bb > 0)
          .map((row) =>
            toTopPlayer({
              name: row.name,
              team: row.team,
              mlbTeam: row.mlbTeam,
              value:
                Math.round((((row.h + row.bb) / (row.ab + row.bb) + row.tb / row.ab) * 1000)) / 1000,
            }),
          ),
        'desc',
      ),
      malliscore: batterMalliscore,
    },
    pitchers: {
      malliscore: pitcherMalliscore,
      k: topN(
        pitcherValues.map((row) =>
          toTopPlayer({ name: row.name, team: row.team, mlbTeam: row.mlbTeam, value: row.k }),
        ),
        'desc',
      ),
      qs: topN(
        pitcherValues.map((row) =>
          toTopPlayer({ name: row.name, team: row.team, mlbTeam: row.mlbTeam, value: row.qs }),
        ),
        'desc',
      ),
      w: topN(
        pitcherValues.map((row) =>
          toTopPlayer({ name: row.name, team: row.team, mlbTeam: row.mlbTeam, value: row.w }),
        ),
        'desc',
      ),
      svhd: topN(
        pitcherValues.map((row) =>
          toTopPlayer({ name: row.name, team: row.team, mlbTeam: row.mlbTeam, value: row.svhd }),
        ),
        'desc',
      ),
      era: topN(
        qualifiedPitchers.map((row) => {
          const ip = outsToDecimalIp(row.ipOuts)
          return toTopPlayer({
            name: row.name,
            team: row.team,
            mlbTeam: row.mlbTeam,
            value: ip > 0 ? (row.er / ip) * 9 : 999,
          })
        }),
        'asc',
      ),
      whip: topN(
        qualifiedPitchers.map((row) => {
          const ip = outsToDecimalIp(row.ipOuts)
          return toTopPlayer({
            name: row.name,
            team: row.team,
            mlbTeam: row.mlbTeam,
            value: ip > 0 ? (row.bb + row.h) / ip : 999,
          })
        }),
        'asc',
      ),
      k9: topN(
        qualifiedPitchers.map((row) => {
          const ip = outsToDecimalIp(row.ipOuts)
          return toTopPlayer({
            name: row.name,
            team: row.team,
            mlbTeam: row.mlbTeam,
            value: ip > 0 ? (row.k / ip) * 9 : 0,
          })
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

    const window = effectiveWindowBounds(bounds)
    const malliscoreOptions = malliscoreOptionsForWeek(week)
    const [rpcData, batting, pitching, snapshotMalliscore] = await Promise.all([
      fetchTopPerformersFromRpc(window.start, window.end),
      fetchWindowRows<BattingStatRow>(
        'batting_stats',
        BATTING_COLUMNS,
        window.start,
        window.end,
      ),
      fetchWindowRows<PitchingStatRow>(
        'pitching_stats',
        PITCHING_COLUMNS,
        window.start,
        window.end,
      ),
      snapshotMalliscoreForWeek(week),
    ])

    const finalize = (data: TopPerformersWeek) =>
      enrichTopPerformersMlbTeams(
        applySnapshotMalliscore(data, snapshotMalliscore),
        batting,
        pitching,
      )

    if (rpcData) {
      const enriched = enrichPitchersMalliscore(
        enrichBattersMalliscore(rpcData, batting, malliscoreOptions),
        pitching,
        malliscoreOptions,
      )
      return finalize(enriched)
    }

    if (batting.length === 0 && pitching.length === 0) {
      return finalize(emptyTopPerformersWeek())
    }

    return finalize(aggregateTopPerformers(batting, pitching, malliscoreOptions))
  },
  ['top-performers-by-week'],
  { revalidate: 300, tags: [WAREHOUSE_CACHE_TAG] },
)

export async function getTopPerformers(week: number = 1): Promise<TopPerformersWeek> {
  return getTopPerformersCached(week)
}

const getSeasonTopPerformersCached = unstable_cache(
  async (throughWeek: number): Promise<TopPerformersWeek> => {
    const window = seasonWindowBounds(throughWeek)
    if (!window) return emptyTopPerformersWeek()

    const [rpcData, batting, pitching] = await Promise.all([
      fetchTopPerformersFromRpc(window.start, window.end),
      fetchWindowRows<BattingStatRow>(
        'batting_stats',
        BATTING_COLUMNS,
        window.start,
        window.end,
      ),
      fetchWindowRows<PitchingStatRow>(
        'pitching_stats',
        PITCHING_COLUMNS,
        window.start,
        window.end,
      ),
    ])

    const finalize = (data: TopPerformersWeek) =>
      enrichTopPerformersMlbTeams(data, batting, pitching)

    if (rpcData) {
      const enriched = enrichPitchersMalliscore(
        enrichBattersMalliscore(rpcData, batting, seasonMalliscoreOptions),
        pitching,
        seasonMalliscoreOptions,
      )
      return finalize(enriched)
    }

    if (batting.length === 0 && pitching.length === 0) {
      return finalize(emptyTopPerformersWeek())
    }

    return finalize(aggregateTopPerformers(batting, pitching, seasonMalliscoreOptions))
  },
  ['top-performers-season'],
  { revalidate: 300, tags: [WAREHOUSE_CACHE_TAG] },
)

export async function getSeasonTopPerformers(throughWeek: number): Promise<TopPerformersWeek> {
  return getSeasonTopPerformersCached(throughWeek)
}
