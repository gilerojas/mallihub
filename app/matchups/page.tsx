import {
  getLeagueMeta,
  getMatchupWeeksSorted,
  getMatchupsForWeek,
  getTeams,
} from '@/lib/server/league'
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
    <div className="space-y-6">
      <div className="flex flex-col items-center">
        {availableWeeks.length > 0 && <WeekSelector currentWeek={selectedWeek} availableWeeks={availableWeeks} />}
      </div>

      {meta && (
        <div className="bg-card-bg-alt border border-border-warm rounded-lg p-4 mb-6 shadow-sm">
          <p className="text-xs text-text-secondary leading-relaxed">
            <strong className="text-text-primary">Note:</strong> Scores and category totals below are recomputed from Supabase warehouse rows for this matchup
            week. Snapshot data still provides the schedule and team metadata, but the category winners come
            from <code className="bg-page-bg px-1 rounded font-mono">batting_stats</code> and <code className="bg-page-bg px-1 rounded font-mono">pitching_stats</code>.
          </p>
        </div>
      )}

      {!meta && (
        <p className="text-text-secondary">
          No league snapshot in Supabase yet — matchups will appear after you upload{' '}
          <code className="text-xs bg-page-bg px-1 py-0.5 rounded">web_snapshots</code> via the sync pipeline.
        </p>
      )}
      
      {weekMatchups.length === 0 && (
        <p className="text-text-secondary text-center py-12 font-bold bg-card-bg-alt rounded-xl border border-border-warm">No matchups scheduled or data available for Week {selectedWeek}.</p>
      )}

      <div className="flex flex-col gap-6">
        {weekMatchups.map((m, idx) => {
          const homeTeam = teams[m.home_team]
          const awayTeam = teams[m.away_team]

          const homeName = homeTeam?.name || m.home_team
          const awayName = awayTeam?.name || m.away_team

          const cats = Object.keys(m.categories || {})

          const isTBD = m.score === 'TBD' || m.score === '0-0-0'
          const matchupPhase = getMatchupWeekPhase(m.week)
          const displayScore = scoreFromWinnerPerspective(m.score, m.result)
          
          let statusPillClass = "status-upcoming"
          let statusLabel = "UPCOMING"
          
          if (isTBD) {
            if (matchupPhase === 'ongoing') {
              statusPillClass = "status-ongoing"
              statusLabel = "IN PROGRESS"
            } else if (matchupPhase !== 'future') {
              statusPillClass = "status-pill bg-text-secondary text-white"
              statusLabel = "FINAL (NO DATA)"
            }
          } else {
            statusPillClass = "status-final"
            statusLabel = "FINAL"
          }
          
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
            <div key={idx} className="card p-0 overflow-hidden border border-border-warm">
              {/* Top Side: Teams & Matchup Score */}
              <div className="p-6 bg-card-bg-alt border-b border-border-warm text-center flex flex-col items-center">
                <div className="flex justify-center items-center w-full gap-4 md:gap-8 mb-2">
                  <div className="text-right flex-1">
                    <div className={`font-extrabold text-lg md:text-xl line-clamp-1 ${isAwayWinner ? 'text-accent-green' : 'text-text-primary'}`}>
                      {awayName}
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-text-secondary opacity-70 px-2 bg-page-bg rounded-full">VS</div>
                  <div className="text-left flex-1">
                    <div className={`font-extrabold text-lg md:text-xl line-clamp-1 ${isHomeWinner ? 'text-accent-green' : 'text-text-primary'}`}>
                      {homeName}
                    </div>
                  </div>
                </div>
                
                <div className={`text-3xl font-black font-mono tracking-widest mt-2 ${isTBD ? 'text-text-secondary opacity-60' : 'text-text-primary'}`}>
                  {isTBD ? '0-0-0' : displayScore}
                </div>
                <div className="mt-2">
                  <span className={`status-pill ${statusPillClass}`}>{statusLabel}</span>
                </div>
              </div>

              {/* Bottom Side: Data Table */}
              <div className="overflow-x-auto hide-scrollbar bg-card-bg">
                <table className="data-table">
                  <thead>
                    <tr>
                       <th colSpan={cats.length + 1} className="!py-2 !px-4 text-center bg-card-bg-alt border-b border-border-warm text-[10px]">
                         BATTING & PITCHING
                       </th>
                    </tr>
                    <tr>
                      <th className="!bg-card-bg-alt sticky left-0 z-10 border-r border-border-warm/50">TEAM</th>
                      {cats.map(c => (
                        <th key={c} className="text-center">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="bg-card-bg-alt divide-y divide-border-warm/50">
                    {/* Away Row */}
                    <tr className="hover:bg-page-bg transition-colors">
                      <td className="sticky left-0 z-10 bg-card-bg-alt border-r border-border-warm/50">
                        <div className="font-bold text-text-primary line-clamp-1">{awayName}</div>
                        <div className="text-[10px] font-bold text-text-secondary mt-0.5">{awayTeam?.abbrev || m.away_team}</div>
                      </td>
                      {cats.map(c => {
                        const hv = m.categories[c].home
                        const av = m.categories[c].away
                        const lowerIsBetter = ['ERA', 'WHIP'].includes(c)
                        const numH = typeof hv === 'number' ? hv : null
                        const numA = typeof av === 'number' ? av : null
                        const isWinner = !isTBD && numA !== null && numH !== null && 
                          ((numA > numH && !lowerIsBetter) || (numA < numH && lowerIsBetter))
                        const isTie = !isTBD && numA !== null && numH !== null && numA === numH
                        const displayVal = formatCategoryValue(c, av)
                        
                        let cellClass = ""
                        if (isWinner) cellClass = "cell-win"
                        else if (isTie) cellClass = "cell-tie"
                        else cellClass = "text-text-secondary"

                        return (
                          <td key={c} className={`text-center font-bold ${cellClass}`}>
                            {displayVal}
                          </td>
                        )
                      })}
                    </tr>
                    {/* Home Row */}
                    <tr className="hover:bg-page-bg transition-colors">
                      <td className="sticky left-0 z-10 bg-card-bg-alt border-r border-border-warm/50">
                        <div className="font-bold text-text-primary line-clamp-1">{homeName}</div>
                        <div className="text-[10px] font-bold text-text-secondary mt-0.5">{homeTeam?.abbrev || m.home_team}</div>
                      </td>
                      {cats.map(c => {
                        const hv = m.categories[c].home
                        const av = m.categories[c].away
                        const lowerIsBetter = ['ERA', 'WHIP'].includes(c)
                        const numH = typeof hv === 'number' ? hv : null
                        const numA = typeof av === 'number' ? av : null
                        const isWinner = !isTBD && numH !== null && numA !== null &&
                          ((numH > numA && !lowerIsBetter) || (numH < numA && lowerIsBetter))
                        const isTie = !isTBD && numA !== null && numH !== null && numA === numH
                        const displayVal = formatCategoryValue(c, hv)
                        
                        let cellClass = ""
                        if (isWinner) cellClass = "cell-win"
                        else if (isTie) cellClass = "cell-tie"
                        else cellClass = "text-text-secondary"

                        return (
                          <td key={c} className={`text-center font-bold ${cellClass}`}>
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
