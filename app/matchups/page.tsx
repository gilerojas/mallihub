import { getWebData } from '@/lib/data'
import { scoreFromWinnerPerspective } from '@/lib/matchupScore'
import WeekSelector from '@/components/WeekSelector'

export default async function MatchupsPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined }
}) {
  const data = await getWebData()
  
  // Default to the current live week from meta, unless URL param overrides
  const selectedWeek = searchParams.week ? parseInt(searchParams.week as string) : data.meta.week
  
  // Extract all unique weeks available in the schedule payload
  const availableWeeks = Array.from(new Set(data.matchups.map(m => m.week))).sort((a, b) => a - b)
  
  // Filter matchups to just the selected week
  const weekMatchups = data.matchups.filter(m => m.week === selectedWeek)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <h1>Head to Head</h1>
        {availableWeeks.length > 0 && <WeekSelector currentWeek={selectedWeek} availableWeeks={availableWeeks} />}
      </div>
      
      {weekMatchups.length === 0 && (
        <p style={{ color: 'var(--color-slate)' }}>No matchups scheduled or data available for Week {selectedWeek}.</p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {weekMatchups.map((m, idx) => {
          const homeTeam = data.teams[m.home_team]
          const awayTeam = data.teams[m.away_team]

          const homeName = homeTeam?.name || m.home_team
          const awayName = awayTeam?.name || m.away_team
          const homeRecord = homeTeam?.record || ''
          const awayRecord = awayTeam?.record || ''
          
          const cats = Object.keys(m.categories || {})

          const isTBD = m.score === 'TBD' || m.score === '0-0-0'
          const displayScore = scoreFromWinnerPerspective(m.score, m.result)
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
                <div style={{ fontWeight: 800, fontSize: '1.5rem', color: isTBD ? 'var(--color-slate)' : 'var(--color-dark-teal)', marginTop: '0.5rem', letterSpacing: '2px', opacity: isTBD ? 0.4 : 1 }}>
                  {isTBD ? 'Upcoming' : displayScore}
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
                      <td style={{ padding: '0.8rem', fontWeight: 800, color: 'var(--color-slate)', borderBottom: '1px solid var(--color-warm-cream)' }}>{m.away_team}</td>
                      {cats.map(c => {
                        const hv = m.categories[c].home
                        const av = m.categories[c].away
                        const lowerIsBetter = ['ERA', 'WHIP'].includes(c)
                        const numH = typeof hv === 'number' ? hv : null
                        const numA = typeof av === 'number' ? av : null
                        const isWinner = !isTBD && numA !== null && numH !== null && 
                          ((numA > numH && !lowerIsBetter) || (numA < numH && lowerIsBetter))
                        const displayVal = numA !== null && !Number.isInteger(numA) ? numA.toFixed(3) : av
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
                      <td style={{ padding: '0.8rem', fontWeight: 800, color: 'var(--color-slate)' }}>{m.home_team}</td>
                      {cats.map(c => {
                        const hv = m.categories[c].home
                        const av = m.categories[c].away
                        const lowerIsBetter = ['ERA', 'WHIP'].includes(c)
                        const numH = typeof hv === 'number' ? hv : null
                        const numA = typeof av === 'number' ? av : null
                        const isWinner = !isTBD && numH !== null && numA !== null &&
                          ((numH > numA && !lowerIsBetter) || (numH < numA && lowerIsBetter))
                        const displayVal = numH !== null && !Number.isInteger(numH) ? numH.toFixed(3) : hv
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
