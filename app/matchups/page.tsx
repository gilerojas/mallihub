import { Suspense } from 'react'
import {
  getLeagueMeta,
  getMatchupWeeksSorted,
  getSnapshotMatchups,
  getTeams,
} from '@/lib/server/league'
import { getMatchupWeekPhase } from '@/lib/matchupDates'
import {
  scoreFromWinnerPerspective,
  winnerPerspectiveFromHomeFirst,
} from '@/lib/matchupScore'
import { getLiveEspnMatchupScores, isEspnLiveConfigured } from '@/lib/server/espn-live'
import { MATCHUP_CATEGORY_ORDER } from '@/lib/server/contracts'
import WeekSelector from '@/components/WeekSelector'

export const dynamic = 'force-dynamic'

function formatCategoryValue(category: string, value: number | string): string | number {
  if (typeof value !== 'number') return value
  if (Number.isInteger(value)) return value
  if (category === 'OPS') return value.toFixed(4)
  return value.toFixed(3)
}

function numericCategoryWinner(
  category: string,
  home: number,
  away: number,
  side: 'home' | 'away',
): { isWinner: boolean; isTie: boolean } {
  const lowerIsBetter = category === 'ERA' || category === 'WHIP'
  const isTie = Math.abs(home - away) < 1e-9
  if (isTie) return { isWinner: false, isTie: true }
  const homeWins =
    (home > away && !lowerIsBetter) || (home < away && lowerIsBetter)
  const awayWins = !homeWins
  if (side === 'home') return { isWinner: homeWins, isTie: false }
  return { isWinner: awayWins, isTie: false }
}

export default async function MatchupsPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined }
}) {
  const fromParam = searchParams.week ? parseInt(searchParams.week as string, 10) : NaN

  const [meta, teams, availableWeeks, snapshotMatchups] = await Promise.all([
    getLeagueMeta(),
    getTeams(),
    getMatchupWeeksSorted(),
    getSnapshotMatchups(),
  ])

  const selectedWeek = Number.isFinite(fromParam) ? fromParam : meta?.week ?? 1
  const [liveEspnScores, espnLiveConfigured] = await Promise.all([
    getLiveEspnMatchupScores(selectedWeek),
    isEspnLiveConfigured(),
  ])
  const espnLiveActive = espnLiveConfigured && liveEspnScores.size > 0

  const weekMatchups = snapshotMatchups.filter((matchup) => matchup.week === selectedWeek)

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center">
        {availableWeeks.length > 0 && (
          <Suspense
            fallback={
              <div className="text-sm font-bold text-text-secondary mb-6">Loading week selector…</div>
            }
          >
            <WeekSelector currentWeek={selectedWeek} availableWeeks={availableWeeks} />
          </Suspense>
        )}
      </div>

      {meta && (
        <div className="bg-card-bg-alt border border-border-warm rounded-lg p-4 mb-6 shadow-sm">
          <p className="text-xs text-text-secondary leading-relaxed">
            <strong className="text-text-primary">Note:</strong> Headline W-L-T is shown from live ESPN when available
            (respects min-IP rules for ERA/WHIP/K/9). Snapshot export scores may differ and appear below when they do.
            Category cells use the ESPN export snapshot for the selected week.
          </p>
        </div>
      )}

      {!meta && (
        <p className="text-text-secondary">
          No league snapshot in Supabase yet. Matchups will appear after you upload{' '}
          <code className="text-xs bg-page-bg px-1 py-0.5 rounded">web_snapshots</code> via the sync pipeline.
        </p>
      )}
      
      {weekMatchups.length === 0 && (
        <p className="text-text-secondary text-center py-12 font-bold bg-card-bg-alt rounded-lg border border-border-warm">No matchups scheduled or data available for Week {selectedWeek}.</p>
      )}

      <div className="flex flex-col gap-6">
        {weekMatchups.map((m, idx) => {
          const homeTeam = teams[m.home_team]
          const awayTeam = teams[m.away_team]

          const homeName = homeTeam?.name || m.home_team
          const awayName = awayTeam?.name || m.away_team

          const cats = MATCHUP_CATEGORY_ORDER.filter((category) => m.categories?.[category] != null)

          const isTBD = m.score === 'TBD' || m.score === '0-0-0'
          const matchupPhase = getMatchupWeekPhase(m.week)
          const espnHomeFirst = liveEspnScores.get(`${m.home_team}|${m.away_team}`)
          const espnDisplay = espnHomeFirst ? winnerPerspectiveFromHomeFirst(espnHomeFirst) : null
          const snapshotDisplay = scoreFromWinnerPerspective(m.score, m.result)
          const headlineDisplay = espnDisplay ?? (isTBD ? '0-0-0' : snapshotDisplay)
          const headlineSource = espnDisplay ? 'espn' : 'snapshot'
          
          let statusPillClass = "status-upcoming"
          let statusLabel = "UPCOMING"
          
          if (isTBD && !espnDisplay) {
            if (matchupPhase === 'ongoing') {
              statusPillClass = "status-ongoing"
              statusLabel = "IN PROGRESS"
            } else if (matchupPhase !== 'future') {
              statusPillClass = "status-pill bg-text-secondary text-white"
              statusLabel = "FINAL (NO DATA)"
            }
          } else if (matchupPhase === 'ongoing' && headlineSource === 'espn') {
            statusPillClass = "status-ongoing"
            statusLabel = "IN PROGRESS"
          } else {
            statusPillClass = "status-final"
            statusLabel = "FINAL"
          }
          
          const scoreForWinner = espnHomeFirst ?? m.score
          const matchTokens = scoreForWinner !== 'TBD' && scoreForWinner !== '0-0-0' ? scoreForWinner.split('-') : []
          let homeCatsWon = 0
          let awayCatsWon = 0
          if (matchTokens.length === 3) {
            homeCatsWon = parseInt(matchTokens[0], 10)
            awayCatsWon = parseInt(matchTokens[1], 10)
          }
          const isHomeWinner = matchTokens.length === 3 && homeCatsWon > awayCatsWon
          const isAwayWinner = matchTokens.length === 3 && awayCatsWon > homeCatsWon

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
                
                <div className={`text-3xl font-black font-mono tracking-widest mt-2 ${headlineDisplay === '0-0-0' || headlineDisplay === 'TBD' ? 'text-text-secondary opacity-60' : 'text-text-primary'}`}>
                  {headlineDisplay}
                </div>
                {headlineSource === 'espn' && (
                  <p className="mt-1 text-[10px] font-black uppercase tracking-wider text-accent-orange">
                    ESPN Official
                  </p>
                )}
                {headlineSource !== 'espn' && espnLiveConfigured && !isTBD && (
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-text-secondary">
                    Snapshot export
                  </p>
                )}
                {!espnLiveConfigured && (
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-text-secondary">
                    ESPN live not configured
                  </p>
                )}
                {espnLiveConfigured && !espnLiveActive && !isTBD && (
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-accent-orange/80">
                    ESPN live unavailable — check ESPN_S2 / ESPN_SWID on Vercel
                  </p>
                )}
                {espnDisplay && snapshotDisplay !== espnDisplay && !isTBD && (
                  <p className="mt-1 text-xs font-mono text-text-secondary">
                    Snapshot {snapshotDisplay}
                  </p>
                )}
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
                        const pair = m.categories?.[c]
                        if (!pair) {
                          return (
                            <td key={c} className="text-center font-bold text-text-secondary">
                              -
                            </td>
                          )
                        }
                        const hv = pair.home
                        const av = pair.away
                        const numH = typeof hv === 'number' ? hv : null
                        const numA = typeof av === 'number' ? av : null
                        let isWinner = false
                        let isTie = false
                        if (!isTBD && pair.outcome) {
                          isWinner = pair.outcome === 'away'
                          isTie = pair.outcome === 'tie'
                        } else if (!isTBD && numA !== null && numH !== null) {
                          const w = numericCategoryWinner(c, numH, numA, 'away')
                          isWinner = w.isWinner
                          isTie = w.isTie
                        }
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
                        const pair = m.categories?.[c]
                        if (!pair) {
                          return (
                            <td key={c} className="text-center font-bold text-text-secondary">
                              -
                            </td>
                          )
                        }
                        const hv = pair.home
                        const av = pair.away
                        const numH = typeof hv === 'number' ? hv : null
                        const numA = typeof av === 'number' ? av : null
                        let isWinner = false
                        let isTie = false
                        if (!isTBD && pair.outcome) {
                          isWinner = pair.outcome === 'home'
                          isTie = pair.outcome === 'tie'
                        } else if (!isTBD && numH !== null && numA !== null) {
                          const w = numericCategoryWinner(c, numH, numA, 'home')
                          isWinner = w.isWinner
                          isTie = w.isTie
                        }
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
