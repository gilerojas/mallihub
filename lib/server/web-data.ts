import 'server-only'

import { unstable_cache, unstable_noStore as noStore } from 'next/cache'

import {
  type WarehouseFreshness,
  type WarehouseFreshnessDisplay,
  type WebDataPayload,
  WAREHOUSE_CACHE_TAG,
} from '@/lib/server/contracts'
import { MATCHUP_DATES, MATCHUP_ISO_BOUNDS } from '@/lib/matchupDates'
import {
  getServerSupabase,
  getServerSupabaseRuntimeInfo,
} from '@/lib/server/supabase'

type LatestSnapshotRow = {
  week: number
  captured_at: string | null
  payload: WebDataPayload | null
}

type WarehouseStatusRpcRow = {
  web_week?: number | null
  snapshot_captured_at?: string | null
  payload_last_updated?: string | null
  latest_batting_date?: string | null
  latest_pitching_date?: string | null
  latest_roster_date?: string | null
}

export type SnapshotDiagnostics = {
  projectRef: string | null
  keySource: 'anon'
  issue: 'ok' | 'no_visible_snapshot' | 'missing_payload' | 'query_error'
  error: string | null
  latestVisibleWeek: number | null
  capturedAt: string | null
  hasPayload: boolean
  payloadKeys: string[]
}

async function fetchLatestDate(table: 'batting_stats' | 'pitching_stats' | 'rosters') {
  const supabase = getServerSupabase()
  const { data, error } = await supabase
    .from(table)
    .select('date')
    .order('date', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    throw new Error(`${table} freshness query failed: ${error.message}`)
  }

  return data?.date ?? null
}

function normalizeWarehouseStatus(data: unknown): WarehouseFreshness | null {
  const row = Array.isArray(data) ? data[0] : data
  if (!row || typeof row !== 'object') return null

  const value = row as WarehouseStatusRpcRow
  return {
    webWeek: value.web_week ?? null,
    snapshotCapturedAt: value.snapshot_captured_at ?? null,
    payloadLastUpdated: value.payload_last_updated ?? null,
    latestBattingDate: value.latest_batting_date ?? null,
    latestPitchingDate: value.latest_pitching_date ?? null,
    latestRosterDate: value.latest_roster_date ?? null,
  }
}

const getLatestSnapshotRowCached = unstable_cache(
  async (): Promise<LatestSnapshotRow | null> => {
    const supabase = getServerSupabase()
    const runtime = getServerSupabaseRuntimeInfo()
    const { data, error } = await supabase
      .from('web_snapshots')
      .select('week,captured_at,payload')
      .order('week', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error) {
      throw new Error(`web_snapshots query failed: ${error.message}`)
    }

    if (!data) {
      console.warn(
        `[MalliHub] No visible web snapshot in project ${runtime.projectRef ?? 'unknown'} using ${runtime.keySource} credentials.`,
      )
      return null
    }

    if (!data.payload) {
      console.warn(
        `[MalliHub] Latest web snapshot for week ${data.week} in project ${runtime.projectRef ?? 'unknown'} has no payload.`,
      )
    }

    return {
      week: data.week,
      captured_at: data.captured_at ?? null,
      payload: (data.payload as WebDataPayload) ?? null,
    }
  },
  ['latest-web-snapshot'],
  { revalidate: 300, tags: [WAREHOUSE_CACHE_TAG] },
)

/** Uncached: navbar freshness must reflect Supabase on every navigation and after REFRESH DATA. */
async function fetchWarehouseFreshnessFromSupabase(): Promise<WarehouseFreshness> {
  const supabase = getServerSupabase()
  const { data, error } = await supabase.rpc('get_warehouse_status')

  if (!error) {
    const normalized = normalizeWarehouseStatus(data)
    if (normalized) {
      return normalized
    }
  }

  const snapshot = await getLatestSnapshotRowCached()
  const [latestBattingDate, latestPitchingDate, latestRosterDate] = await Promise.all([
    fetchLatestDate('batting_stats'),
    fetchLatestDate('pitching_stats'),
    fetchLatestDate('rosters'),
  ])

  return {
    webWeek: snapshot?.week ?? null,
    snapshotCapturedAt: snapshot?.captured_at ?? null,
    payloadLastUpdated: snapshot?.payload?.meta?.last_updated ?? null,
    latestBattingDate,
    latestPitchingDate,
    latestRosterDate,
  }
}

export type LatestWebSnapshot = {
  week: number
  captured_at: string | null
  payload: WebDataPayload
}

export async function getLatestWebSnapshot(): Promise<LatestWebSnapshot | null> {
  const row = await getLatestSnapshotRowCached()
  if (!row?.payload) {
    return null
  }
  return {
    week: row.week,
    captured_at: row.captured_at,
    payload: row.payload,
  }
}

export async function getWebData(): Promise<WebDataPayload> {
  const snapshot = await getLatestWebSnapshot()
  if (!snapshot) {
    throw new Error(
      'No web snapshot found in Supabase. Run FantasyXII supabase-sync (web_data) or insert a row into public.web_snapshots.',
    )
  }
  return snapshot.payload
}

export async function getLatestSnapshotDiagnostics(): Promise<SnapshotDiagnostics> {
  noStore()

  const supabase = getServerSupabase()
  const runtime = getServerSupabaseRuntimeInfo()
  const { data, error } = await supabase
    .from('web_snapshots')
    .select('week,captured_at,payload')
    .order('week', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    return {
      projectRef: runtime.projectRef,
      keySource: runtime.keySource,
      issue: 'query_error',
      error: error.message,
      latestVisibleWeek: null,
      capturedAt: null,
      hasPayload: false,
      payloadKeys: [],
    }
  }

  if (!data) {
    return {
      projectRef: runtime.projectRef,
      keySource: runtime.keySource,
      issue: 'no_visible_snapshot',
      error: null,
      latestVisibleWeek: null,
      capturedAt: null,
      hasPayload: false,
      payloadKeys: [],
    }
  }

  const payload = data.payload as Record<string, unknown> | null
  return {
    projectRef: runtime.projectRef,
    keySource: runtime.keySource,
    issue: payload ? 'ok' : 'missing_payload',
    error: null,
    latestVisibleWeek: data.week,
    capturedAt: data.captured_at ?? null,
    hasPayload: Boolean(payload),
    payloadKeys: payload ? Object.keys(payload).sort() : [],
  }
}

export async function getWarehouseFreshness(): Promise<WarehouseFreshness> {
  noStore()
  return fetchWarehouseFreshnessFromSupabase()
}

function formatMatchupEndShort(week: number): string | null {
  const end = MATCHUP_ISO_BOUNDS[week]?.end
  if (!end) return null
  return new Date(`${end}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/** Latest calendar day present in warehouse stat/roster tables (YYYY-MM-DD from DB). */
function maxWarehouseTableDate(freshness: WarehouseFreshness): string | null {
  const rows = [
    freshness.latestBattingDate,
    freshness.latestPitchingDate,
    freshness.latestRosterDate,
  ].filter((v): v is string => Boolean(v && v.trim()))
  if (rows.length === 0) return null
  return rows.reduce((a, b) => (a >= b ? a : b))
}

export function formatWarehouseFreshnessDisplay(
  freshness: WarehouseFreshness,
): WarehouseFreshnessDisplay {
  const week = freshness.webWeek
  const range = week != null ? MATCHUP_DATES[week] : null
  const endShort = week != null ? formatMatchupEndShort(week) : null

  let scheduleLine: string
  if (week != null && range) {
    scheduleLine = endShort ? `Week ${week} · ${range} · ends ${endShort}` : `Week ${week} · ${range}`
  } else if (week != null) {
    scheduleLine = `Week ${week}`
  } else {
    scheduleLine = 'Matchup week unknown'
  }

  const hubIso = freshness.payloadLastUpdated
  const whMax = maxWarehouseTableDate(freshness)

  const parts: string[] = []
  if (hubIso) {
    const d = new Date(hubIso)
    parts.push(
      `League file ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`,
    )
  }
  if (whMax) {
    const d = new Date(`${whMax}T12:00:00`)
    parts.push(
      `Daily stats through ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
    )
  }

  const dataLine = parts.length > 0 ? parts.join(' · ') : 'No sync metadata'

  return { scheduleLine, dataLine }
}

/** Single-line fallback (e.g. logs); prefer `formatWarehouseFreshnessDisplay` in UI. */
export function formatWarehouseFreshnessLabel(freshness: WarehouseFreshness): string {
  const { scheduleLine, dataLine } = formatWarehouseFreshnessDisplay(freshness)
  return `${scheduleLine} — ${dataLine}`
}

const EXPORT_UPDATED_TZ = 'America/New_York'

/** Navbar line for `web_data.json` / payload `meta.last_updated` (US Eastern). */
export function formatExportUpdatedForNav(
  iso: string | null | undefined,
): string | null {
  if (!iso?.trim()) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const formatted = d.toLocaleString('en-US', {
    timeZone: EXPORT_UPDATED_TZ,
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  return `Export updated: ${formatted} ET`
}
