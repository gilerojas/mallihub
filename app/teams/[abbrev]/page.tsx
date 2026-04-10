import { getWebData } from '@/lib/data'
import { isMatchupWeekOngoing } from '@/lib/matchupDates'
import { scoreFromWinnerPerspective } from '@/lib/matchupScore'

export default async function TeamProfilePage({ params }: { params: { abbrev: string } }) {
  const data = await getWebData()
  const { teams, matchups } = data
  
  const abbrev = params.abbrev
  const teamInfo = teams[abbrev]
  
  if (!teamInfo) {
    return <div><h1>Team Not Found</h1></div>
  }

  // Filter matchups involving this team
  const teamMatchups = matchups.filter(m => m.home_team === abbrev || m.away_team === abbrev)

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
            {abbrev}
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
              <th>Opponent</th>
              <th>Result</th>
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            {teamMatchups.map((m, idx) => {
              const isHome = m.home_team === abbrev
              const opponent = isHome ? m.away_team : m.home_team
              
              const definitive =
                m.result === 'Tie'
                  ? 'TIE'
                  : (m.result === 'Home' && isHome) || (m.result === 'Away' && !isHome)
                    ? 'WIN'
                    : 'LOSS'
              const resultLabel = isMatchupWeekOngoing(m.week) ? 'ONGOING' : definitive
              const resColor =
                resultLabel === 'ONGOING'
                  ? 'var(--color-burnt-orange)'
                  : resultLabel === 'WIN'
                    ? 'var(--color-green)'
                    : resultLabel === 'LOSS'
                      ? '#d32f2f'
                      : '#6c7a86'

              return (
                <tr key={idx}>
                  <td>{m.week}</td>
                  <td style={{ fontWeight: 600 }}>{opponent}</td>
                  <td style={{ color: resColor, fontWeight: 700 }}>{resultLabel}</td>
                  <td>{scoreFromWinnerPerspective(m.score, m.result)}</td>
                </tr>
              )
            })}
            
            {teamMatchups.length === 0 && (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', padding: '2rem', color: '#6c7a86' }}>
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
