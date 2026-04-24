import {
  getLeagueMeta,
  getMatchupWeeksSorted,
  getMatchupsForWeek,
  getTeams,
} from '@/lib/server/league'

/** Recomputed matchups use `unstable_cache`; avoid shipping a fully static RSC shell for this page. */
export const dynamic = 'force-dynamic'
import { getMatchupWeekPhase } from '@/lib/matchupDates'
import { scoreFromWinnerPerspective } from '@/lib/matchupScore'
import WeekSelector from '@/components/WeekSelector'

function formatCategoryValue(category: string, value: number | string): string | number {
  if (typeof value !== 'number') return value
  if (Number.isInteger(value)) return value
  if (category === 'OPS') return value.toFixed(4)
  return value.toFixed(3)
}

export default async function MatchupsPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined }
}) {
   const [meta, teams, availableWeeks] = await Promise.all([
    getLeagueMeta(),
    getTeams(),
    getMatchupWeeksSorted(),
  ])

  const fromParam = searchParams.week ? parseInt(searchParams.week as string, 10) : NaN
  const selectedWeek = Number.isFinite(fromParam) ? fromParam : meta?.week ?? 1

  const weekMatchups = await getMatchupsForWeek(selectedWeek)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <h1>Head to Head</h1>
        {availableWeeks.length > 0 && <WeekSelector currentWeek={selectedWeek} availableWeeks={availableWeeks} />}
      </div>

      {meta && (
        <p className="matchups-source-note">
          Scores and category totals below are recomputed from Supabase warehouse rows for this matchup
          week. Snapshot data still provides the schedule and team metadata, but the category winners come
          from `batting_stats` and `pitching_stats`. After a deploy, use <strong>REFRESH DATA</strong> in the
          nav if numbers look stale (Next.js caches recomputations for a few minutes).
        </p>
      )}

      {!meta && (
        <p style={{ marginTop: '1rem', color: 'var(--color-slate)', lineHeight: 1.5 }}>
          No league snapshot in Supabase yet — matchups will appear after you upload{' '}
          <code style={{ fontSize: '0.85em' }}>web_snapshots</code> via the sync pipeline.
        </p>
      )}
      
      {weekMatchups.length === 0 && (
        <p style={{ color: 'var(--color-slate)' }}>No matchups scheduled or data available for Week {selectedWeek}.</p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {weekMatchups.map((m, idx) => {
          const homeTeam = teams[m.home_team]
          const awayTeam = teams[m.away_team]

          const homeName = homeTeam?.name || m.home_team
          const awayName = awayTeam?.name || m.away_team

          const cats = Object.keys(m.categories || {})

          const isTBD = m.score === 'TBD' || m.score === '0-0-0'
          const matchupPhase = getMatchupWeekPhase(m.week)
          const displayScore = scoreFromWinnerPerspective(m.score, m.result)
          const statusLabel = isTBD
            ? matchupPhase === 'future'
              ? 'Upcoming'
              : matchupPhase === 'ongoing'
                ? 'In Progress'
                : 'Final unavailable'
            : displayScore
          const matchTokens = !isTBD ? m.score.split('-') : []
          let homeCatsWon = 0
          let awayCatsWon = 0
          if (matchTokens.length === 3) {
            homeCatsWon = parseInt(matchTokens[0], 10)
            awayCatsWon = parseInt(matchTokens[1], 10)
          }
          const isHomeWinner = !isTBD && homeCatsWon > awayCatsWon
          const isAwayWinner = !isTBD && awayCatsWon > homeCatsWon

          return (
            <div key={idx} style={{ 
              display: 'flex', 
              flexDirection: 'column',
              background: 'var(--color-off-white)', 
              borderRadius: '12px', 
              overflow: 'hidden',
              boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
            }}>
              {/* Top Side: Teams & Matchup Score */}
              <div style={{ 
                padding: '1.5rem', 
                borderBottom: '1px solid var(--color-warm-cream)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.8rem',
                backgroundColor: 'rgba(255, 255, 255, 0.5)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%', gap: '2rem' }}>
                  <div style={{ textAlign: 'right', flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: '1.3rem', color: isAwayWinner ? 'var(--color-forest-green)' : 'var(--color-dark-teal)' }}>{awayName}</div>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--color-slate)', opacity: 0.7 }}>vs</div>
                  <div style={{ textAlign: 'left', flex: 1 }}>
                     <div style={{ fontWeight: 800, fontSize: '1.3rem', color: isHomeWinner ? 'var(--color-forest-green)' : 'var(--color-dark-teal)' }}>{homeName}</div>
                  </div>
                </div>
                <div style={{ fontWeight: 800, fontSize: '1.5rem', color: isTBD ? 'var(--color-slate)' : 'var(--color-dark-teal)', marginTop: '0.5rem', letterSpacing: '2px', opacity: isTBD ? 0.6 : 1 }}>
                  {statusLabel}
                </div>
              </div>

              {/* Right Side: Data Table */}
              <div style={{ flex: '1 1 auto', overflowX: 'auto', backgroundColor: 'white' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center', minWidth: '600px' }}>
                  <thead>
                    <tr>
                       <th colSpan={cats.length + 1} style={{ padding: '0.5rem', borderBottom: '1px solid var(--color-warm-cream)', color: 'var(--color-slate)', fontSize: '0.8rem', letterSpacing: '0.05em' }}>BATTING & PITCHING</th>
                    </tr>
                    <tr>
                      <th style={{ padding: '0.8rem', borderBottom: '1px solid var(--color-warm-cream)' }}></th>
                      {cats.map(c => (
                        <th key={c} style={{ padding: '0.8rem', borderBottom: '1px solid var(--color-warm-cream)', color: 'var(--color-slate)', fontSize: '0.85rem' }}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {/* Away Row */}
                    <tr>
                      <td
                        style={{
                          padding: '0.8rem',
                          textAlign: 'left',
                          color: 'var(--color-slate)',
                          borderBottom: '1px solid var(--color-warm-cream)',
                          verticalAlign: 'top',
                        }}
                      >
                        <div style={{ fontWeight: 800, lineHeight: 1.25 }}>{awayName}</div>
                        <div style={{ fontSize: '0.72rem', opacity: 0.75, fontWeight: 600 }}>{m.away_team}</div>
                      </td>
                      {cats.map(c => {
                        const hv = m.categories[c].home
                        const av = m.categories[c].away
                        const lowerIsBetter = ['ERA', 'WHIP'].includes(c)
                        const numH = typeof hv === 'number' ? hv : null
                        const numA = typeof av === 'number' ? av : null
                        const isWinner = !isTBD && numA !== null && numH !== null && 
                          ((numA > numH && !lowerIsBetter) || (numA < numH && lowerIsBetter))
                        const displayVal = formatCategoryValue(c, av)
                        return (
                          <td key={c} style={{ 
                            padding: '0.8rem', 
                            borderBottom: '1px solid var(--color-warm-cream)',
                            backgroundColor: isWinner ? 'rgba(102, 187, 106, 0.15)' : 'transparent',
                            color: isWinner ? 'var(--color-forest-green)' : 'var(--color-slate)',
                            fontWeight: isWinner ? 700 : 500,
                            fontFamily: 'var(--font-mono)'
                          }}>
                            {displayVal}
                          </td>
                        )
                      })}
                    </tr>
                    {/* Home Row */}
                    <tr>
                      <td style={{ padding: '0.8rem', textAlign: 'left', color: 'var(--color-slate)', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 800, lineHeight: 1.25 }}>{homeName}</div>
                        <div style={{ fontSize: '0.72rem', opacity: 0.75, fontWeight: 600 }}>{m.home_team}</div>
                      </td>
                      {cats.map(c => {
                        const hv = m.categories[c].home
                        const av = m.categories[c].away
                        const lowerIsBetter = ['ERA', 'WHIP'].includes(c)
                        const numH = typeof hv === 'number' ? hv : null
                        const numA = typeof av === 'number' ? av : null
                        const isWinner = !isTBD && numH !== null && numA !== null &&
                          ((numH > numA && !lowerIsBetter) || (numH < numA && lowerIsBetter))
                        const displayVal = formatCategoryValue(c, hv)
                        return (
                          <td key={c} style={{ 
                            padding: '0.8rem', 
                            backgroundColor: isWinner ? 'rgba(102, 187, 106, 0.15)' : 'transparent',
                            color: isWinner ? 'var(--color-forest-green)' : 'var(--color-slate)',
                            fontWeight: isWinner ? 700 : 500,
                            fontFamily: 'var(--font-mono)'
                          }}>
                            {displayVal}
                          </td>
                        )
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
