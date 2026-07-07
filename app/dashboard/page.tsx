import React, { Suspense } from 'react'
import Link from 'next/link'

import {
  getDashboardInsights,
  type MatchupMarket,
  type TeamWeeklyForm,
  type WeeklyCategoryChart,
} from '@/lib/server/dashboard-insights'
import { getCurrentMatchupWeek, isMatchupWeekOngoing } from '@/lib/matchupDates'
import { getLeagueMeta, getMatchupWeeksSorted, getSnapshotMatchups, getStandings, getTeams } from '@/lib/server/league'
import { getTopPerformers } from '@/lib/server/leaderboards'
import { computeStreaksFromMatchups, pickHottestWinStreak } from '@/lib/server/streaks'
import { getLatestSnapshotDiagnostics } from '@/lib/server/web-data'
import { winnerPerspectiveScore } from '@/lib/matchupScore'
import WeekSelector from '@/components/WeekSelector'

function formatPct(value: number): string {
  return `${Math.round(value * 100)}%`
}

const CHART_WIDTH = 260
const CHART_HEIGHT = 140
const CHART_START_X = 8

function probabilityX(point: MatchupMarket['points'][number], totalDays: number): number {
  if (totalDays <= 1) return CHART_START_X
  const dayIndex = Math.max(0, point.dayNumber - 1)
  const xStep = (CHART_WIDTH - CHART_START_X) / (totalDays - 1)
  return CHART_START_X + dayIndex * xStep
}

function probabilityPath(points: MatchupMarket['points'], side: 'home' | 'away', totalDays: number): string {
  if (points.length === 0) return ''
  return points
    .map((point, index) => {
      const probability = side === 'home' ? point.homeProb : point.awayProb
      const x = probabilityX(point, totalDays)
      const y = CHART_HEIGHT - probability * CHART_HEIGHT
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
}

function ProbabilityCard({ market }: { market: MatchupMarket }) {
  const homePct = market.latestHomeProb
  const awayPct = 1 - homePct
  const homeLeads = homePct >= awayPct
  const latestPoint = market.points[market.points.length - 1]
  const xAxisPoints = market.points
  const leaderName = homeLeads ? market.homeName : market.awayName
  const leaderAbbrev = homeLeads ? market.homeAbbrev : market.awayAbbrev
  const leaderPct = homeLeads ? homePct : awayPct
  const yTicks = [1, 0.75, 0.5, 0.25, 0]

  return (
    <article className="card p-0 overflow-hidden">
      <div className="border-b border-border-warm/60 bg-card-bg px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-wider text-text-secondary">Matchup Probability</p>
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
        <div className="grid grid-cols-[1fr_auto] items-start gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-wider text-text-secondary">Projected Edge</p>
            <p className="mt-1 truncate text-lg font-black text-text-primary">{leaderName}</p>
            <p className="text-[10px] font-black uppercase tracking-wider text-accent-orange">
              {leaderAbbrev} leads by {Math.abs(Math.round((homePct - awayPct) * 100))} pts
            </p>
          </div>
          <div className="text-right">
            <p className="text-4xl font-black tracking-tight text-text-primary">{formatPct(leaderPct)}</p>
            <p className="text-[10px] font-black uppercase tracking-wider text-text-secondary">Win Probability</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className={`rounded-lg border px-3 py-2 ${homeLeads ? 'border-accent-green bg-accent-green/10' : 'border-border-warm bg-page-bg'}`}>
            <p className="truncate text-sm font-black text-text-primary">{market.homeAbbrev}</p>
            <p className="font-mono text-2xl font-black text-text-primary">{formatPct(homePct)}</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Home</p>
          </div>
          <div className={`rounded-lg border px-3 py-2 text-right ${!homeLeads ? 'border-accent-orange bg-accent-orange/10' : 'border-border-warm bg-page-bg'}`}>
            <p className="truncate text-sm font-black text-text-primary">{market.awayAbbrev}</p>
            <p className="font-mono text-2xl font-black text-text-primary">{formatPct(awayPct)}</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Away</p>
          </div>
        </div>

        <div className="rounded-lg border border-border-warm/70 bg-card-bg-alt p-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-wider text-text-secondary">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-accent-green" />{market.homeAbbrev}</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-accent-orange" />{market.awayAbbrev}</span>
            </div>
            <span>{latestPoint?.label ?? 'Today'}</span>
          </div>
          <div className="grid grid-cols-[32px_1fr] gap-2">
            <div className="relative h-[140px]">
              {yTicks.map((tick) => (
                <span
                  key={tick}
                  className="absolute right-0 translate-y-1/2 font-mono text-[9px] font-bold text-text-secondary"
                  style={{ bottom: `${tick * 100}%` }}
                >
                  {Math.round(tick * 100)}%
                </span>
              ))}
            </div>
            <div>
              <div className="relative h-[140px]">
                <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} className="absolute inset-0 h-full w-full" role="img" aria-label="Matchup probability by day" preserveAspectRatio="none">
                  {yTicks.map((tick) => {
                    const y = CHART_HEIGHT - tick * CHART_HEIGHT
                    return <line key={tick} x1="0" y1={y} x2={CHART_WIDTH} y2={y} stroke="#DCD7D0" strokeDasharray="3 5" />
                  })}
                  <path d={probabilityPath(market.points, 'away', market.totalDays)} fill="none" stroke="#E8712B" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  <path d={probabilityPath(market.points, 'home', market.totalDays)} fill="none" stroke="#2E7D32" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  {market.points.map((point) => {
                    const x = probabilityX(point, market.totalDays)
                    const isLatest = point.date === latestPoint?.date
                    return (
                      <React.Fragment key={`dots-${point.date}`}>
                        <circle cx={x} cy={CHART_HEIGHT - point.homeProb * CHART_HEIGHT} r={isLatest ? '4' : '3'} fill="#2E7D32" />
                        <circle cx={x} cy={CHART_HEIGHT - point.awayProb * CHART_HEIGHT} r={isLatest ? '4' : '3'} fill="#E8712B" />
                      </React.Fragment>
                    )
                  })}
                </svg>
                <div className="absolute inset-0">
                  {market.points.map((point) => {
                    const xPct = (probabilityX(point, market.totalDays) / CHART_WIDTH) * 100
                    const tooltipX = xPct > 78 ? 'right-0' : xPct < 22 ? 'left-0' : 'left-1/2 -translate-x-1/2'
                    const tooltipVertical = Math.min(point.homeProb, point.awayProb) < 0.22 ? 'bottom-2' : 'top-2'
                    return (
                      <button
                        key={point.date}
                        type="button"
                        className="group/day absolute inset-y-0 z-0 w-9 -translate-x-1/2 cursor-crosshair rounded-sm outline-none hover:z-30 focus-visible:z-30 focus-visible:ring-2 focus-visible:ring-accent-orange/70"
                        style={{ left: `${xPct}%` }}
                            aria-label={`Day ${point.dayNumber}: ${market.homeAbbrev} ${formatPct(point.homeProb)}, ${market.awayAbbrev} ${formatPct(point.awayProb)}, score ${winnerPerspectiveScore(point.homeWins, point.awayWins, point.ties)}`}
                      >
                        <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-accent-orange/0 transition-colors group-hover/day:bg-accent-orange/30 group-focus-visible/day:bg-accent-orange/30" />
                        <span
                          className={`pointer-events-none absolute z-10 hidden min-w-[132px] rounded-md border border-border-warm bg-card-bg px-3 py-2 text-left shadow-lg group-hover/day:block group-focus-visible/day:block ${tooltipVertical} ${tooltipX}`}
                        >
                          <span className="block text-[10px] font-black uppercase tracking-wider text-text-secondary">
                            D{point.dayNumber} · {point.label}
                          </span>
                          <span className="mt-1 flex items-center justify-between gap-3 font-mono text-xs font-black text-text-primary">
                            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-accent-green" />{market.homeAbbrev}</span>
                            <span>{formatPct(point.homeProb)}</span>
                          </span>
                          <span className="mt-1 flex items-center justify-between gap-3 font-mono text-xs font-black text-text-primary">
                            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-accent-orange" />{market.awayAbbrev}</span>
                            <span>{formatPct(point.awayProb)}</span>
                          </span>
                          <span className="mt-1 block text-[10px] font-bold uppercase tracking-wider text-text-secondary">Score {winnerPerspectiveScore(point.homeWins, point.awayWins, point.ties)}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="relative mt-2 h-3 font-mono text-[9px] font-bold text-text-secondary">
                {xAxisPoints.map((point) => (
                  <span
                    key={point.date}
                    className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                    style={{ left: `${(probabilityX(point, market.totalDays) / CHART_WIDTH) * 100}%` }}
                  >
                    D{point.dayNumber}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-text-secondary">
            <span>Start {formatPct(market.priorHomeProb)} {market.homeAbbrev}</span>
            <span>{market.points.length}/{market.totalDays} days tracked</span>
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

function WeeklyCategoryChartCard({ chart }: { chart: WeeklyCategoryChart }) {
  const hasValues = chart.values.length > 0 && chart.max > 0
  const shownValues = chart.values.slice(0, 8)

  return (
    <article className="rounded-lg border border-border-warm bg-card-bg-alt p-3 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="m-0 text-lg font-black leading-none text-text-primary">{chart.label}</h3>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-text-secondary">
            {chart.lowerIsBetter ? 'Lower is better' : 'Higher is better'}
          </p>
        </div>
        <div className="rounded-md bg-page-bg px-2 py-1 text-right">
          <p className="text-[9px] font-black uppercase tracking-wider text-text-secondary">Mean</p>
          <p className="font-mono text-xs font-black text-text-primary">
            {hasValues ? chart.mean : '--'}
          </p>
        </div>
      </div>

      {hasValues ? (
        <div className="space-y-2">
          {shownValues.map((row) => {
            const width = Math.max(8, Math.min(100, (row.value / chart.max) * 100))
            const tone = row.betterThanMean ? 'bg-accent-green' : 'bg-accent-orange'
            return (
              <div key={`${chart.category}-${row.team}`} className="grid grid-cols-[42px_1fr_42px] items-center gap-2">
                <span className="truncate font-mono text-[10px] font-black text-text-secondary">{row.abbrev}</span>
                <div className="h-3 overflow-hidden rounded-sm bg-page-bg">
                  <div className={`h-full rounded-sm ${tone}`} style={{ width: `${width}%` }} />
                </div>
                <span className="text-right font-mono text-[10px] font-black text-text-primary">{row.display}</span>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="flex min-h-[108px] items-center justify-center rounded-md border border-dashed border-border-warm bg-page-bg px-3 text-center">
          <p className="max-w-[22ch] text-xs font-bold leading-snug text-text-secondary">
            Waiting for active Week {chart.category === 'ERA' || chart.category === 'WHIP' ? 'pitching' : 'stat'} rows
          </p>
        </div>
      )}
    </article>
  )
}

function AwardCard({
  label,
  title,
  value,
  meta,
}: {
  label: string
  title: string
  value: string
  meta: string
}) {
  return (
    <article className="card-highlight p-4">
      <p className="text-[10px] font-black uppercase tracking-wider text-text-secondary">{label}</p>
      <h3 className="mt-2 line-clamp-2 text-xl font-black leading-tight text-text-primary">{title}</h3>
      <div className="mt-4 flex items-end justify-between gap-3">
        <span className="font-mono text-3xl font-black tracking-tight text-text-primary">{value}</span>
        <span className="text-right text-xs font-bold text-text-secondary">{meta}</span>
      </div>
    </article>
  )
}

function mvpAwardCopy(
  role: 'batter' | 'pitcher',
  isOngoing: boolean,
  player: { name: string; team: string } | undefined,
  completedDays: number | undefined,
): { label: string; meta: string } {
  const base = role === 'batter' ? 'Week MVP Batter' : 'Week MVP Pitcher'
  const label = isOngoing ? `${base} · So Far` : base

  if (!player) {
    return {
      label,
      meta: isOngoing ? 'No data yet this week' : role === 'batter' ? 'No batter data' : 'No pitcher data',
    }
  }

  if (isOngoing && completedDays) {
    return {
      label,
      meta: `${player.team} · Day ${completedDays} so far`,
    }
  }

  return { label, meta: player.team }
}

function highlightMvpCopy(
  role: 'batter' | 'pitcher',
  isOngoing: boolean,
  completedDays: number | undefined,
): { title: string; subtitle: string } {
  const base = role === 'batter' ? 'Top Batter' : 'Top Pitcher'
  return {
    title: isOngoing ? `${base} · So Far` : base,
    subtitle: isOngoing && completedDays
      ? `Performance Score · Day ${completedDays}`
      : 'Performance Score',
  }
}

function MalliscoreInfo() {
  return (
    <details className="relative">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md border border-border-warm bg-card-bg-alt px-3 py-2 text-[10px] font-black uppercase tracking-wider text-text-primary shadow-sm transition-colors hover:bg-page-bg [&::-webkit-details-marker]:hidden">
        <span className="material-symbols-outlined text-sm text-accent-orange">info</span>
        How MVP scores work
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-[min(92vw,430px)] rounded-lg border border-border-warm bg-card-bg p-4 text-sm leading-relaxed text-text-secondary shadow-xl">
        <h3 className="m-0 text-base font-black text-text-primary">Malliscore logic</h3>
        <p className="mt-2">
          The score compares each qualified player against the same weekly player pool using z-scores. A positive score means the player was above the weekly field after category weights.
        </p>
        <p className="mt-3">
          <strong className="text-text-primary">Batters:</strong> minimum 12 PA. H, R, HR, TB, RBI, SB, and OPS are scored. HR, SB, and OPS get a small boost because they are more impact-heavy.
        </p>
        <p className="mt-3">
          <strong className="text-text-primary">Pitchers:</strong> minimum 4 IP. K, QS, W, K/9, and SVHD add points. ERA and WHIP subtract their z-score, so lower ERA/WHIP improves the total.
        </p>
        <p className="mt-3 font-mono text-xs text-text-primary">
          Score = weighted sum of category z-scores.
        </p>
      </div>
    </details>
  )
}

function CollapsibleSection({
  title,
  aside,
  children,
}: {
  title: string
  aside?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <details open className="group/collapse">
      <summary className="mb-3 flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-1 py-2 transition-colors hover:bg-card-bg-alt [&::-webkit-details-marker]:hidden">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-lg text-text-secondary transition-transform group-open/collapse:rotate-90">chevron_right</span>
          <h2 className="m-0 text-xl font-black tracking-tight text-text-primary md:text-2xl">{title}</h2>
        </div>
        {aside}
      </summary>
      <div>{children}</div>
    </details>
  )
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined }
}) {
  const [standings, meta, teams, snapshotMatchups, availableWeeks] = await Promise.all([
    getStandings(),
    getLeagueMeta(),
    getTeams(),
    getSnapshotMatchups(),
    getMatchupWeeksSorted(),
  ])
  const fromParam = searchParams.week ? parseInt(searchParams.week as string, 10) : NaN
  const defaultWeek = meta ? getCurrentMatchupWeek(meta.week) : availableWeeks[availableWeeks.length - 1] ?? 1
  const selectedWeek = Number.isFinite(fromParam) ? fromParam : defaultWeek
  const insights = await getDashboardInsights(selectedWeek)
  const displayWeek = insights?.week ?? selectedWeek
  const [topPerformers, seasonTopPerformers] = meta
    ? await Promise.all([getTopPerformers(displayWeek), getSeasonTopPerformers(displayWeek)])
    : [null, null]
  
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

  const streaks = computeStreaksFromMatchups(snapshotMatchups, displayWeek)
  const hottest = pickHottestWinStreak(standings, streaks)
  const hasHotStreak = hottest !== null
  
  const weekIsOngoing = isMatchupWeekOngoing(displayWeek)
  const weekTopBatter = topPerformers?.batters?.malliscore?.[0]
  const weekTopPitcher = topPerformers?.pitchers?.malliscore?.[0]
  const seasonTopBatter = seasonTopPerformers?.batters?.malliscore?.[0]
  const seasonTopPitcher = seasonTopPerformers?.pitchers?.malliscore?.[0]
  const weekMvpBatterMeta = weekTopBatter
    ? weekIsOngoing && insights
      ? `${weekTopBatter.team} · Day ${insights.completedDays} so far`
      : weekTopBatter.team
    : weekIsOngoing
      ? 'No batter data yet'
      : 'No batter data'
  const weekMvpPitcherMeta = weekTopPitcher
    ? weekIsOngoing && insights
      ? `${weekTopPitcher.team} · Day ${insights.completedDays} so far`
      : weekTopPitcher.team
    : weekIsOngoing
      ? 'No pitcher data yet'
      : 'No pitcher data'
  const isOngoingWeek = isMatchupWeekOngoing(displayWeek)
  const completedDays = insights?.completedDays
  const batterAward = mvpAwardCopy('batter', isOngoingWeek, topBatter, completedDays)
  const pitcherAward = mvpAwardCopy('pitcher', isOngoingWeek, topPitcher, completedDays)
  const batterHighlight = highlightMvpCopy('batter', isOngoingWeek, completedDays)
  const pitcherHighlight = highlightMvpCopy('pitcher', isOngoingWeek, completedDays)
  const categoryKing = insights?.teamLeaderboard?.find((row) => row.categoriesLed > 0)
  const categoryLeaderText = categoryKing
    ? `${categoryKing.abbrev} led ${categoryKing.categoriesLed} categories`
    : 'No category leader yet'

  return (
    <div className="space-y-8">
      {/* Week Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="text-label-caps uppercase tracking-wider text-text-secondary mb-1 block">Current Period</span>
          <h1 className="mb-0 text-4xl font-black tracking-tight text-text-primary">Week {displayWeek}</h1>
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

      {availableWeeks.length > 0 && (
        <div className="flex justify-center">
          <Suspense fallback={<div className="text-sm font-bold text-text-secondary">Loading week selector...</div>}>
            <WeekSelector currentWeek={displayWeek} availableWeeks={availableWeeks} />
          </Suspense>
        </div>
      )}

      <CollapsibleSection title="League Highlights">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Top Batter */}
          <div className="card-highlight group">
            <div className="absolute -right-4 -top-4 opacity-[0.03] group-hover:opacity-[0.06] transition-opacity">
              <span className="material-symbols-outlined text-[100px]">sports_baseball</span>
            </div>
            <div className="relative z-10 flex flex-col h-full justify-between gap-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-text-secondary mb-1">{batterHighlight.title}</p>
                <p className="text-[9px] font-bold uppercase tracking-wider text-text-secondary/80 mb-0.5">{batterHighlight.subtitle}</p>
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
                <p className="text-[10px] font-black uppercase tracking-wider text-text-secondary mb-1">{pitcherHighlight.title}</p>
                <p className="text-[9px] font-bold uppercase tracking-wider text-text-secondary/80 mb-0.5">{pitcherHighlight.subtitle}</p>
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
      </CollapsibleSection>

      {insights && insights.marketMatchups.length > 0 && (
        <CollapsibleSection title="Matchup Probability">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {insights.marketMatchups.map((market) => (
              <ProbabilityCard key={`${market.homeTeam}-${market.awayTeam}`} market={market} />
            ))}
          </div>
        </CollapsibleSection>
      )}

      {insights && insights.weeklyForm.length > 0 && (
        <CollapsibleSection title="Weekly Form Board">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {insights.weeklyForm.slice(0, 9).map((form) => (
              <TeamFormCard key={form.team} form={form} />
            ))}
          </div>
        </CollapsibleSection>
      )}

      {insights && insights.categoryCharts.length > 0 && (
        <CollapsibleSection
          title="Weekly Category Graphs"
          aside={<span className="text-[10px] font-bold uppercase tracking-wider text-accent-orange">Carousel style</span>}
        >
          <div className="mb-3 flex justify-end">
            <MalliscoreInfo />
          </div>
          <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            <AwardCard
              label="Category King"
              title={categoryKing?.name ?? 'Waiting for leaders'}
              value={categoryKing ? String(categoryKing.categoriesLed) : '--'}
              meta={categoryLeaderText}
            />
            <AwardCard
              label={batterAward.label}
              title={topBatter?.name ?? 'N/A'}
              value={topBatter != null ? topBatter.value.toFixed(2) : '--'}
              meta={batterAward.meta}
            />
            <AwardCard
              label={pitcherAward.label}
              title={topPitcher?.name ?? 'N/A'}
              value={topPitcher != null ? topPitcher.value.toFixed(2) : '--'}
              meta={pitcherAward.meta}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {insights.categoryCharts.map((chart) => (
              <WeeklyCategoryChartCard key={chart.category} chart={chart} />
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* Standings */}
      <CollapsibleSection
        title="League Standings"
        aside={<span className="text-[10px] font-bold text-accent-orange bg-accent-orange/10 px-2 py-1 rounded">Top {PLAYOFF_SPOTS} Qualify</span>}
      >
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
      </CollapsibleSection>
    </div>
  )
}
