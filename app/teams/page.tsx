import { getDashboardInsights, type WeeklyTeamLeaderboardRow } from '@/lib/server/dashboard-insights'
import { getLeagueMeta, getTeams } from '@/lib/server/league'
import Link from 'next/link'

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter((w) => w.length > 0)
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase()
}

function TeamLeaderboardCard({
  rows,
  week,
  asOfDate,
}: {
  rows: WeeklyTeamLeaderboardRow[]
  week: number
  asOfDate?: string
}) {
  const topRows = rows.slice(0, 10)
  const weekLabel = asOfDate
    ? `Week ${week} · stats through ${asOfDate}`
    : `Week ${week}`

  return (
    <section className="card p-0 overflow-hidden">
      <div className="border-b border-border-warm bg-card-bg-alt px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-text-secondary">Category Performance</p>
            <h2 className="mt-1 text-xl font-black text-text-primary md:text-2xl">Team Leaderboard</h2>
            <p className="mt-1 text-xs font-semibold text-text-secondary">{weekLabel}</p>
          </div>
          <details className="relative shrink-0">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md border border-border-warm bg-card-bg px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-text-primary transition-colors hover:bg-page-bg [&::-webkit-details-marker]:hidden">
              <span className="material-symbols-outlined text-sm text-accent-orange">info</span>
              How scoring works
            </summary>
            <div className="absolute right-0 z-20 mt-2 w-[min(92vw,380px)] rounded-lg border border-border-warm bg-card-bg p-4 text-sm leading-relaxed text-text-secondary shadow-xl">
              <p>
                Each of the 14 matchup categories ranks every team by this week&apos;s totals so far.
              </p>
              <p className="mt-2">
                <strong className="text-text-primary">CAT PTS</strong> adds rank points per category: 1st gets the most, last gets 1.
              </p>
              <p className="mt-2">
                <strong className="text-text-primary">#1</strong> counts categories led. <strong className="text-text-primary">TOP 3</strong> counts top-three finishes. <strong className="text-text-primary">WON CATS</strong> lists the categories a team is winning.
              </p>
            </div>
          </details>
        </div>
      </div>
      <div className="overflow-x-auto hide-scrollbar">
        <table className="data-table">
          <thead>
            <tr className="bg-card-bg-alt">
              <th className="text-center w-12 !px-2">RK</th>
              <th className="min-w-[160px]">TEAM</th>
              <th className="text-center" title="Sum of category rank points this week">CAT PTS</th>
              <th className="text-center" title="Categories ranked 1st">#1</th>
              <th className="text-center" title="Categories ranked in the top 3">TOP 3</th>
              <th className="min-w-[130px]" title="Categories currently led">WON CATS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-warm/50 bg-card-bg-alt">
            {topRows.map((row, index) => (
              <tr key={row.team}>
                <td className="text-center !px-2">
                  <span className={`rank-pill ${index === 0 ? 'rank-pill-first' : index < 3 ? 'rank-pill-playoff' : 'rank-pill-default'}`}>
                    {index + 1}
                  </span>
                </td>
                <td>
                  <Link href={`/teams/${row.team}`} className="group">
                    <div className="font-bold text-text-primary transition-colors group-hover:text-accent-green">{row.name}</div>
                    <div className="text-[10px] font-bold text-text-secondary">{row.abbrev}</div>
                  </Link>
                </td>
                <td className="text-center font-mono font-black text-text-primary">{row.score}</td>
                <td className="text-center font-mono font-black text-accent-green">{row.categoriesLed}</td>
                <td className="text-center font-mono font-black text-text-primary">{row.topThree}</td>
                <td className="text-xs font-bold text-text-secondary">
                  {row.bestCategories.length > 0 ? row.bestCategories.slice(0, 4).join(', ') : '--'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default async function TeamsPage() {
  const [teams, meta, insights] = await Promise.all([getTeams(), getLeagueMeta(), getDashboardInsights()])
  const entries = Object.entries(teams)
  const leaderboardWeek = insights?.week ?? meta?.week

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center mb-8">
        <span className="text-label-caps uppercase tracking-wider text-text-secondary mb-1">MalliHub Directory</span>
        <h1 className="text-3xl font-black text-text-primary mb-0">League Teams</h1>
      </div>

      {entries.length === 0 && (
        <p className="text-text-secondary text-center">
          No team data yet. Load a <code className="text-xs bg-page-bg px-1 py-0.5 rounded">web_snapshots</code> payload from Supabase to populate this page.
        </p>
      )}

      {insights && insights.teamLeaderboard.length > 0 && leaderboardWeek != null && (
        <TeamLeaderboardCard
          rows={insights.teamLeaderboard}
          week={leaderboardWeek}
          asOfDate={insights.asOfDate}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {entries.map(([id, team]) => {
          const displayTag = team.abbrev || getInitials(team.name)
          return (
            <Link key={id} href={`/teams/${id}`} className="block h-full group">
              <div className="card-highlight h-full flex items-center gap-4 border-border-warm bg-card-bg-alt">
                <div className="w-14 h-14 shrink-0 rounded-lg flex items-center justify-center leading-none bg-accent-green/10 text-accent-green group-hover:bg-accent-green/20 transition-all group-hover:scale-105">
                  <span className="font-black text-xs tracking-tight text-center px-1">
                    {displayTag}
                  </span>
                </div>
                <div className="flex flex-col min-w-0">
                  <h3 className="font-bold text-text-primary m-0 leading-tight group-hover:text-accent-green transition-colors line-clamp-2">
                    {team.name}
                  </h3>
                  <p className="text-text-secondary text-xs mt-1 font-semibold opacity-80 truncate">{team.owner}</p>
                  {team.record && (
                    <span className="text-[10px] font-black font-mono text-text-secondary/60 mt-1">{team.record}</span>
                  )}
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
