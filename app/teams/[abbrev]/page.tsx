import { getTeam, getTeamMatchups, getTeams } from '@/lib/server/league'
import { getMatchupWeekPhase, isMatchupWeekOngoing, MATCHUP_DATES } from '@/lib/matchupDates'
import { scoreFromWinnerPerspective } from '@/lib/matchupScore'

// The route segment is named [abbrev] but now actually receives a team_id string
export default async function TeamProfilePage({ params }: { params: { abbrev: string } }) {
  const teamId = params.abbrev   // e.g. "3", "12", "15" — the ESPN team_id

  const [teamInfo, teamMatchups, teams] = await Promise.all([
    getTeam(teamId),
    getTeamMatchups(teamId),
    getTeams(),
  ])

  if (!teamInfo) {
    return (
      <div>
        <h1>Team Not Found</h1>
        <p style={{ color: 'var(--color-slate)' }}>No team with ID &ldquo;{teamId}&rdquo; found in the latest snapshot.</p>
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '1.5rem', marginBottom: '2rem' }}>
        <div style={{
          backgroundColor: 'var(--color-bg)',
          width: '100px', height: '100px',
          borderRadius: '16px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 800, color: 'var(--color-green)', fontSize: '2rem'
        }}>
          {teamInfo.abbrev}
        </div>
        <div>
          <h1 style={{ marginBottom: '0.5rem' }}>{teamInfo.name}</h1>
          <p style={{ color: '#6c7a86', fontWeight: 500, fontSize: '1.1rem' }}>
            Manager: {teamInfo.owner} &bull; Record: {teamInfo.record}
          </p>
        </div>
      </div>

      <h2>Recent Matchups</h2>
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Week</th>
              <th>Dates</th>
              <th>Opponent</th>
              <th>Result</th>
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            {teamMatchups.map((m, idx) => {
              const homeId = String(m.home_team)
              const awayId = String(m.away_team)
              const isHome = homeId === teamId
              const opponentId = isHome ? awayId : homeId
              const opponentInfo = teams[opponentId]
              const opponentDisplay = opponentInfo
                ? `${opponentInfo.name} (${opponentInfo.abbrev})`
                : opponentId

              const isTBD = m.result === 'TBD' || m.score === 'TBD' || m.score === '0-0-0'
              const phase = getMatchupWeekPhase(m.week)

              const definitive =
                m.result === 'Tie'
                  ? 'TIE'
                  : (m.result === 'Home' && isHome) || (m.result === 'Away' && !isHome)
                    ? 'WIN'
                    : 'LOSS'

              const resultLabel = isTBD
                ? phase === 'future'
                  ? 'UPCOMING'
                  : phase === 'ongoing'
                    ? 'ONGOING'
                    : 'NO FINAL'
                : isMatchupWeekOngoing(m.week)
                  ? 'ONGOING'
                  : definitive

              const resColor =
                resultLabel === 'ONGOING'
                  ? 'var(--color-burnt-orange)'
                  : resultLabel === 'UPCOMING'
                    ? 'var(--color-slate)'
                    : resultLabel === 'NO FINAL'
                      ? 'var(--color-slate)'
                      : resultLabel === 'WIN'
                        ? 'var(--color-green)'
                        : resultLabel === 'LOSS'
                          ? '#d32f2f'
                          : '#6c7a86'

              const weekDateLabel = MATCHUP_DATES[m.week] ?? '—'

              return (
                <tr key={idx}>
                  <td style={{ fontWeight: 700 }}>Wk {m.week}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--color-slate)' }}>{weekDateLabel}</td>
                  <td style={{ fontWeight: 600 }}>{opponentDisplay}</td>
                  <td style={{ color: resColor, fontWeight: 700 }}>{resultLabel}</td>
                  <td>{isTBD ? '—' : scoreFromWinnerPerspective(m.score, m.result)}</td>
                </tr>
              )
            })}

            {teamMatchups.length === 0 && (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: '#6c7a86' }}>
                  No matchups played yet this season.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
