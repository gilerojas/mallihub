import 'server-only'

import { unstable_noStore } from 'next/cache'

import type {
  Matchup,
  TeamInfo,
  TeamStanding,
  WebDataPayload,
} from '@/lib/server/contracts'
import { getRecomputedMatchupsForWeek } from '@/lib/server/recomputed-matchups'
import { getLatestWebSnapshot } from '@/lib/server/web-data'

function assertPayloadShape(payload: WebDataPayload) {
  if (!payload.meta) {
    throw new Error('web_snapshots payload missing meta')
  }
  if (!Array.isArray(payload.standings)) {
    throw new Error('web_snapshots payload missing standings')
  }
  if (!Array.isArray(payload.matchups)) {
    throw new Error('web_snapshots payload missing matchups')
  }
  if (!payload.teams || typeof payload.teams !== 'object') {
    throw new Error('web_snapshots payload missing teams')
  }
}

export async function getLeagueMeta(): Promise<WebDataPayload['meta'] | null> {
  const snap = await getLatestWebSnapshot()
  if (!snap) return null
  assertPayloadShape(snap.payload)
  return snap.payload.meta
}

export async function getStandings(): Promise<TeamStanding[]> {
  const snap = await getLatestWebSnapshot()
  if (!snap) return []
  assertPayloadShape(snap.payload)
  return snap.payload.standings
}

/** Matchup rows from the latest web snapshot (ESPN/export_web results, not recomputed). */
export async function getSnapshotMatchups(): Promise<Matchup[]> {
  const snap = await getLatestWebSnapshot()
  if (!snap) return []
  assertPayloadShape(snap.payload)
  return snap.payload.matchups
}

export async function getMatchups(): Promise<Matchup[]> {
  const snap = await getLatestWebSnapshot()
  if (!snap) return []
  assertPayloadShape(snap.payload)

  const weeks = Array.from(new Set(snap.payload.matchups.map((m) => m.week))).sort((a, b) => a - b)
  const recomputed = await Promise.all(weeks.map((week) => getRecomputedMatchupsForWeek(week)))
  return recomputed.flat()
}

export async function getTeams(): Promise<Record<string, TeamInfo>> {
  const snap = await getLatestWebSnapshot()
  if (!snap) return {}
  assertPayloadShape(snap.payload)
  return snap.payload.teams
}

export async function getMatchupWeeksSorted(): Promise<number[]> {
  const snap = await getLatestWebSnapshot()
  if (!snap) return []
  assertPayloadShape(snap.payload)
  return Array.from(new Set(snap.payload.matchups.map((m) => m.week))).sort((a, b) => a - b)
}

export async function getMatchupsForWeek(week: number): Promise<Matchup[]> {
  unstable_noStore()
  return getRecomputedMatchupsForWeek(week)
}

export async function getTeam(abbrev: string): Promise<TeamInfo | undefined> {
  const teams = await getTeams()
  return teams[abbrev]
}

export async function getTeamMatchups(abbrev: string): Promise<Matchup[]> {
  const snap = await getLatestWebSnapshot()
  if (!snap) return []
  assertPayloadShape(snap.payload)

  const scheduledWeeks = Array.from(
    new Set(
      snap.payload.matchups
        .filter((m) => m.home_team === abbrev || m.away_team === abbrev)
        .map((m) => m.week),
    ),
  ).sort((a, b) => a - b)

  const recomputed = await Promise.all(
    scheduledWeeks.map((week) => getRecomputedMatchupsForWeek(week)),
  )

  return recomputed
    .flat()
    .filter((m) => m.home_team === abbrev || m.away_team === abbrev)
}
