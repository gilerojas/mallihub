import { getTeam, getTeamMatchups, getTeams } from '@/lib/server/league'
import { MATCHUP_DATES } from '@/lib/matchupDates'
import { notFound } from 'next/navigation'

export default async function TeamProfilePage({
  params,
}: {
  params: { abbrev: string }
}) {
  const teamIdStr = params.abbrev
  const team = await getTeam(teamIdStr)
  
  if (!team) {
    notFound()
  }

  const matchups = await getTeamMatchups(teamIdStr)
  const allTeams = await getTeams()

  return (
    <div className="space-y-8">
      {/* Team Header */}
      <div className="card bg-card-bg-alt border border-border-warm flex flex-col md:flex-row items-center md:items-start gap-6 p-8">
        <div className="bg-accent-green/10 w-24 h-24 rounded-2xl flex items-center justify-center text-3xl font-black text-accent-green shadow-sm">
          {team.abbrev || teamIdStr}
        </div>
        <div className="flex-1 text-center md:text-left">
          <h1 className="text-4xl font-black text-text-primary mb-2 line-clamp-1">{team.name}</h1>
          <div className="flex flex-col md:flex-row gap-2 md:gap-6 text-sm">
            <p className="text-text-secondary font-semibold"><strong className="text-text-primary mr-1">MANAGER:</strong> {team.owner}</p>
            <p className="text-text-secondary font-semibold"><strong className="text-text-primary mr-1">RECORD:</strong> {team.record}</p>
          </div>
        </div>
      </div>

      {/* Matchups Section */}
      <section>
        <h2 className="text-label-caps uppercase tracking-widest text-text-secondary mb-3 px-1">SEASON MATCHUPS</h2>
        <div className="card p-0 overflow-hidden border border-border-warm bg-card-bg-alt">
          <div className="overflow-x-auto hide-scrollbar">
            <table className="data-table">
              <thead>
                <tr className="bg-card-bg-alt border-b border-border-warm">
                  <th className="w-16 text-center">Wk</th>
                  <th className="min-w-[150px]">Dates</th>
                  <th className="min-w-[180px]">Opponent</th>
                  <th className="text-center w-24">Result</th>
                  <th className="text-center min-w-[100px]">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm/50">
                {matchups.map((m) => {
                  const isHome = m.home_team === teamIdStr
                  const oppId = isHome ? m.away_team : m.home_team
                  const opp = allTeams[oppId]
                  
                  // Score parsing
                  let displayScore = m.score
                  if (m.score !== 'TBD' && m.score !== '0-0-0') {
                    const parts = m.score.split('-')
                    if (parts.length === 3) {
                       displayScore = isHome ? `${parts[0]}-${parts[1]}-${parts[2]}` : `${parts[1]}-${parts[0]}-${parts[2]}`
                    }
                  }

                  let resultClass = "status-upcoming"
                  let resultLabel = m.result

                  if (m.result === 'WIN') {
                    resultClass = "status-final"
                    resultLabel = "WIN"
                  } else if (m.result === 'LOSS') {
                    resultClass = "bg-accent-red/10 text-accent-red"
                    resultLabel = "LOSS"
                  } else if (m.result === 'TIE') {
                    resultClass = "bg-accent-gold/10 text-accent-gold"
                    resultLabel = "TIE"
                  } else if (m.result === 'ONGOING') {
                    resultClass = "status-ongoing"
                  } else if (m.result === 'UPCOMING') {
                    resultClass = "status-upcoming"
                  }

                  return (
                    <tr key={m.week} className="hover:bg-page-bg transition-colors">
                      <td className="text-center font-bold text-text-primary">{m.week}</td>
                      <td className="text-xs text-text-secondary font-mono">{MATCHUP_DATES[m.week] || 'Unknown dates'}</td>
                      <td className="font-bold text-text-primary">
                         {opp ? (
                            <span className="flex items-center gap-1.5">
                              {opp.name} <span className="text-[10px] bg-page-bg text-text-secondary px-1.5 py-0.5 rounded">{opp.abbrev || oppId}</span>
                            </span>
                         ) : (
                           oppId
                         )}
                      </td>
                      <td className="text-center">
                        <span className={`status-pill ${resultClass}`}>{resultLabel}</span>
                      </td>
                      <td className="text-center font-mono font-bold text-text-primary">
                        {displayScore}
                      </td>
                    </tr>
                  )
                })}
                {matchups.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-text-secondary">
                      No matchups found for this team.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  )
}
