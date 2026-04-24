import { notFound } from 'next/navigation'

import { getTeam, getTeamMatchups } from '@/lib/server/league'
import { getMatchupWeekPhase, isMatchupWeekOngoing } from '@/lib/matchupDates'
import { scoreFromWinnerPerspective } from '@/lib/matchupScore'

export default async function TeamProfilePage({ params }: { params: { abbrev: string } }) {
  const abbrev = params.abbrev
  const [teamInfo, teamMatchups] = await Promise.all([
    getTeam(abbrev),
    getTeamMatchups(abbrev),
  ])

  if (!teamInfo) {
    notFound()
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
