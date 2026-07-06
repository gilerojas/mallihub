import React from 'react'
import Link from 'next/link'

import { getDashboardInsights, type MatchupMarket, type TeamWeeklyForm } from '@/lib/server/dashboard-insights'
import { getLeagueMeta, getSnapshotMatchups, getStandings, getTeams } from '@/lib/server/league'
import { getTopPerformers } from '@/lib/server/leaderboards'
import { computeStreaksFromMatchups, pickHottestWinStreak } from '@/lib/server/streaks'
import { getLatestSnapshotDiagnostics } from '@/lib/server/web-data'

function formatPct(value: number): string {
  return `${Math.round(value * 100)}%`
}

function sparklinePath(points: MatchupMarket['points'], side: 'home' | 'away'): string {
  if (points.length === 0) return ''
  const width = 240
  const height = 64
  const xStep = points.length > 1 ? width / (points.length - 1) : 0
  return points
    .map((point, index) => {
      const probability = side === 'home' ? point.homeProb : point.awayProb
      const x = points.length > 1 ? index * xStep : width / 2
      const y = height - probability * height
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
}

function MarketCard({ market }: { market: MatchupMarket }) {
  const homePct = market.latestHomeProb
  const awayPct = 1 - homePct
  const homeLeads = homePct >= awayPct
  const latestPoint = market.points[market.points.length - 1]

  return (
    <article className="card p-0 overflow-hidden">
      <div className="border-b border-border-warm/60 bg-card-bg px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-wider text-text-secondary">Win Market</p>
            <h3 className="mt-1 text-base font-black leading-tight text-text-primary">
              {market.awayAbbrev} at {market.homeAbbrev}
            </h3>
          </div>
          <div className="rounded-md bg-page-bg px-2 py-1 text-right">
            <p className="text-[10px] font-black uppercase tracking-wider text-text-secondary">Live Score</p>
            <p className="font-mono text-sm font-black text-text-primary">{market.latestScore}</p>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="min-w-0">
            <p className={`truncate text-sm font-black ${homeLeads ? 'text-accent-green' : 'text-text-primary'}`}>
              {market.homeName}
            </p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Home</p>
          </div>
          <div className="text-center">
            <p className="text-3xl font-black tracking-tight text-text-primary">{formatPct(homePct)}</p>
            <p className="text-[10px] font-black uppercase tracking-wider text-accent-orange">
              {market.projectedWinner}
            </p>
          </div>
          <div className="min-w-0 text-right">
            <p className={`truncate text-sm font-black ${!homeLeads ? 'text-accent-green' : 'text-text-primary'}`}>
              {market.awayName}
            </p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Away {formatPct(awayPct)}</p>
          </div>
        </div>

        <div className="h-3 overflow-hidden rounded-full bg-page-bg">
          <div
            className="h-full rounded-full bg-accent-green transition-all"
            style={{ width: `${Math.round(homePct * 100)}%` }}
          />
        </div>

        <div className="rounded-lg border border-border-warm/70 bg-card-bg-alt p-3">
          <svg viewBox="0 0 240 64" className="h-16 w-full" role="img" aria-label="Probability movement">
            <line x1="0" y1="32" x2="240" y2="32" stroke="#DCD7D0" strokeDasharray="4 4" />
            <path d={sparklinePath(market.points, 'away')} fill="none" stroke="#5D6D7E" strokeWidth="3" opacity="0.5" />
            <path d={sparklinePath(market.points, 'home')} fill="none" stroke="#2E7D32" strokeWidth="4" strokeLinecap="round" />
          </svg>
          <div className="mt-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-text-secondary">
            <span>Open {formatPct(market.priorHomeProb)}</span>
            <span>{latestPoint?.label ?? 'Today'}</span>
          </div>
        </div>
      </div>
    </article>
  )
}

function TeamFormCard({ form }: { form: TeamWeeklyForm }) {
  return (
    <article className="card-highlight p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-wider text-text-secondary">#{form.rank} / {form.record}</p>
          <h3 className="truncate text-base font-black text-text-primary">{form.name}</h3>
        </div>
        <div className={`rounded-md px-2 py-1 font-mono text-sm font-black ${form.trendScore >= 0 ? 'bg-accent-green/10 text-accent-green' : 'bg-accent-red/10 text-accent-red'}`}>
          {form.trendScore > 0 ? '+' : ''}{form.trendScore}
        </div>
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
        {form.weeks.length === 0 && (
          <span className="text-xs font-bold text-text-secondary">No weekly results yet</span>
        )}
        {form.weeks.map((week) => {
          const tone =
            week.result === 'W'
              ? 'bg-accent-green text-white'
              : week.result === 'L'
                ? 'bg-accent-red text-white'
                : 'bg-accent-gold text-charcoal'
          return (
            <div key={`${form.team}-${week.week}`} className={`min-w-[52px] rounded-md px-2 py-2 text-center shadow-sm ${tone}`}>
              <p className="text-[9px] font-black uppercase tracking-wider">W{week.week}</p>
              <p className="text-lg font-black leading-none">{week.result}</p>
              <p className="mt-1 font-mono text-[10px] font-bold opacity-90">{week.score}</p>
            </div>
          )
        })}
      </div>
    </article>
  )
}

export default async function DashboardPage() {
  const [standings, meta, teams, snapshotMatchups, insights] = await Promise.all([
    getStandings(),
    getLeagueMeta(),
    getTeams(),
    getSnapshotMatchups(),
    getDashboardInsights(),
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
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="text-label-caps uppercase tracking-wider text-text-secondary mb-1 block">Current Period</span>
          <h1 className="mb-0 text-4xl font-black tracking-tight text-text-primary">Week {meta.week}</h1>
          <p className="mt-2 text-sm font-semibold text-text-secondary">
            {insights?.weekLabel ?? 'Live matchup'} - Updated {new Date(meta.last_updated).toLocaleString()}
          </p>
        </div>
        {insights && (
          <div className="rounded-lg border border-border-warm bg-card-bg-alt px-4 py-3 shadow-sm">
            <p className="text-[10px] font-black uppercase tracking-wider text-text-secondary">Matchup Progress</p>
            <p className="mt-1 text-2xl font-black text-text-primary">
              Day {insights.completedDays}<span className="text-text-secondary">/{insights.totalDays}</span>
            </p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-accent-orange">As of {insights.asOfDate}</p>
          </div>
        )}
      </div>

      {insights && insights.marketMatchups.length > 0 && (
        <section>
          <div className="mb-3 flex items-end justify-between gap-3 px-1">
            <div>
              <h2 className="m-0 text-label-caps uppercase tracking-wider text-text-secondary">Matchup Market</h2>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {insights.marketMatchups.map((market) => (
              <MarketCard key={`${market.homeTeam}-${market.awayTeam}`} market={market} />
            ))}
          </div>
        </section>
      )}

      {insights && insights.weeklyForm.length > 0 && (
        <section>
          <div className="mb-3 flex items-end justify-between gap-3 px-1">
            <div>
              <h2 className="m-0 text-label-caps uppercase tracking-wider text-text-secondary">Weekly Form Board</h2>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {insights.weeklyForm.slice(0, 9).map((form) => (
              <TeamFormCard key={form.team} form={form} />
            ))}
          </div>
        </section>
      )}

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
