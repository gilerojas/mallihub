import React from 'react'
import Link from 'next/link'

import { getLeagueMeta, getSnapshotMatchups, getStandings, getTeams } from '@/lib/server/league'
import { getTopPerformers } from '@/lib/server/leaderboards'
import { computeStreaksFromMatchups, pickHottestWinStreak } from '@/lib/server/streaks'
import { getLatestSnapshotDiagnostics } from '@/lib/server/web-data'

export default async function DashboardPage() {
  const [standings, meta, teams, snapshotMatchups] = await Promise.all([
    getStandings(),
    getLeagueMeta(),
    getTeams(),
    getSnapshotMatchups(),
  ])
  const topPerformers = meta ? await getTopPerformers(meta.week) : null
  
  const PLAYOFF_SPOTS = 7

  if (!meta) {
    const diagnostics = await getLatestSnapshotDiagnostics()

    return (
      <div className="card max-w-lg mx-auto mt-12">
        <h1 className="mb-4">Standings</h1>
        <p className="text-text-secondary mb-4">
          No league snapshot is loaded yet. MalliHub reads the latest row from{' '}
          <code className="text-xs bg-page-bg px-1 py-0.5 rounded">public.web_snapshots</code> in Supabase.
        </p>
        <p className="text-text-secondary mb-6">
          Run the FantasyXII sync that uploads <code className="text-xs bg-page-bg px-1 py-0.5 rounded">web_data</code>{' '}
          (or insert a row with a non-null <code className="text-xs bg-page-bg px-1 py-0.5 rounded">payload</code>), then refresh.
        </p>
        <div className="bg-page-bg p-4 rounded-lg text-sm text-text-secondary font-mono">
          <strong className="block mb-2 text-text-primary font-sans">Runtime diagnostics</strong>
          <div>Project: {diagnostics.projectRef ?? 'unknown'}</div>
          <div>Credential: {diagnostics.keySource}</div>
          <div>Latest visible week: {diagnostics.latestVisibleWeek ?? 'none'}</div>
          <div>Payload visible: {diagnostics.hasPayload ? 'yes' : 'no'}</div>
          <div>Issue: {diagnostics.error ?? diagnostics.issue}</div>
        </div>
      </div>
    )
  }

  const streaks = computeStreaksFromMatchups(snapshotMatchups, meta.week)
  const hottest = pickHottestWinStreak(standings, streaks)
  const hasHotStreak = hottest !== null
  
  // Get top players if available
  const topBatter = topPerformers?.batters?.malliscore?.[0]
  const topPitcher = topPerformers?.pitchers?.malliscore?.[0]

  return (
    <div className="space-y-8">
      {/* Week Header */}
      <div className="flex flex-col items-center justify-center mb-8">
        <span className="text-label-caps uppercase tracking-wider text-text-secondary mb-1">Current Period</span>
        <span className="text-3xl font-black text-text-primary">Week {meta.week}</span>
        <span className="text-xs font-semibold text-text-secondary mt-2">
          Updated: {new Date(meta.last_updated).toLocaleString()}
        </span>
      </div>

      {/* Highlights Bento */}
      <section>
        <h2 className="text-label-caps uppercase tracking-wider text-text-secondary mb-3 px-1">League Highlights</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Top Batter */}
          <div className="card-highlight group">
            <div className="absolute -right-4 -top-4 opacity-[0.03] group-hover:opacity-[0.06] transition-opacity">
              <span className="material-symbols-outlined text-[100px]">sports_baseball</span>
            </div>
            <div className="relative z-10 flex flex-col h-full justify-between gap-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-text-secondary mb-1">Top Batter</p>
                <p className="text-[9px] font-bold uppercase tracking-wider text-text-secondary/80 mb-0.5">Performance Score</p>
                <h3 className="text-lg font-bold text-text-primary leading-tight line-clamp-1">{topBatter?.name || 'N/A'}</h3>
              </div>
              <div className="flex items-baseline justify-between mt-auto">
                <span className="text-4xl font-black text-text-primary tracking-tight">
                  {topBatter != null ? topBatter.value.toFixed(2) : 'N/A'}
                </span>
                <span className="text-xs font-bold text-text-secondary">{topBatter?.team || ''}</span>
              </div>
            </div>
          </div>

          {/* Hot Streak */}
          <div className="card-highlight group">
            <div className="absolute -right-4 -top-4 opacity-[0.03] group-hover:opacity-[0.06] transition-opacity">
              <span className="material-symbols-outlined text-[100px] text-accent-orange">local_fire_department</span>
            </div>
            <div className="relative z-10 flex flex-col h-full justify-between gap-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-accent-orange mb-1">Hottest Team</p>
                <h3 className="text-lg font-bold text-text-primary leading-tight line-clamp-1">{hasHotStreak ? (teams[hottest.team]?.name || hottest.team) : 'None'}</h3>
              </div>
              <div className="flex items-baseline justify-between mt-auto">
                <span className="text-4xl font-black text-text-primary tracking-tight">{hasHotStreak ? hottest.streak : '-'}</span>
              </div>
            </div>
          </div>

          {/* Top Pitcher */}
          <div className="card-highlight group">
            <div className="absolute -right-4 -top-4 opacity-[0.03] group-hover:opacity-[0.06] transition-opacity">
              <span className="material-symbols-outlined text-[100px] text-text-secondary">sports_baseball</span>
            </div>
            <div className="relative z-10 flex flex-col h-full justify-between gap-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-text-secondary mb-1">Top Pitcher</p>
                <p className="text-[9px] font-bold uppercase tracking-wider text-text-secondary/80 mb-0.5">Performance Score</p>
                <h3 className="text-lg font-bold text-text-primary leading-tight line-clamp-1">{topPitcher?.name || 'N/A'}</h3>
              </div>
              <div className="flex items-baseline justify-between mt-auto">
                <span className="text-4xl font-black text-text-primary tracking-tight">
                  {topPitcher != null ? topPitcher.value.toFixed(2) : 'N/A'}
                </span>
                <span className="text-xs font-bold text-text-secondary">{topPitcher?.team || ''}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Standings */}
      <section>
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="text-label-caps uppercase tracking-wider text-text-secondary m-0">League Standings</h2>
          <span className="text-[10px] font-bold text-accent-orange bg-accent-orange/10 px-2 py-1 rounded">Top {PLAYOFF_SPOTS} Qualify</span>
        </div>
        
        <div className="card p-0 overflow-hidden border border-border-warm">
          <div className="overflow-x-auto hide-scrollbar">
            <table className="data-table">
              <thead>
                <tr className="bg-card-bg-alt border-b border-border-warm">
                  <th className="text-center w-12 !px-2">RK</th>
                  <th className="min-w-[180px]">TEAM</th>
                  <th className="text-center w-12 !px-2">W</th>
                  <th className="text-center w-12 !px-2">L</th>
                  <th className="text-center w-12 !px-2">T</th>
                  <th className="text-center min-w-[80px]">RECORD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm/50 bg-card-bg-alt">
                {standings.map((s, idx) => {
                  const isFirst = idx === 0
                  const inPlayoffs = idx < PLAYOFF_SPOTS
                  const isLastPlayoffSpot = idx === PLAYOFF_SPOTS - 1
                  
                  let rankClass = "rank-pill-default"
                  if (isFirst) rankClass = "rank-pill-first"
                  else if (inPlayoffs) rankClass = "rank-pill-playoff"

                  return (
                    <React.Fragment key={s.team}>
                      <tr className={`transition-colors ${inPlayoffs ? 'bg-[rgba(46,125,50,0.02)]' : ''}`}>
                        <td className="text-center !px-2">
                          <span className={`rank-pill ${rankClass}`}>
                            {s.rank}
                          </span>
                        </td>
                        <td>
                          <Link href={`/teams/${s.team}`} className="flex flex-col sm:flex-row sm:items-center gap-1 group">
                            <span className={`font-bold transition-colors ${inPlayoffs ? 'text-text-primary group-hover:text-accent-green' : 'text-text-secondary group-hover:text-text-primary'}`}>
                              {teams[s.team]?.name || s.team}
                            </span>
                            <span className="text-[10px] font-bold bg-page-bg text-text-secondary px-1.5 py-0.5 rounded sm:ml-1 w-fit">
                              {teams[s.team]?.abbrev || s.team}
                            </span>
                          </Link>
                        </td>
                        <td className={`text-center font-bold !px-2 ${inPlayoffs ? 'text-accent-green' : 'text-text-secondary'}`}>{s.wins}</td>
                        <td className="text-center text-text-secondary !px-2">{s.losses}</td>
                        <td className="text-center text-text-secondary !px-2">{s.ties}</td>
                        <td className={`text-center font-bold ${inPlayoffs ? 'text-text-primary' : 'text-text-secondary'}`}>
                          {s.wins}-{s.losses}-{s.ties}
                        </td>
                      </tr>
                      {isLastPlayoffSpot && (
                        <tr>
                          <td colSpan={6} className="!p-0 border-b border-accent-orange" />
                        </tr>
                      )}
                    </React.Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  )
}
