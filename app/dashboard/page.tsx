import React from 'react'
import { getWebData } from '@/lib/data'

export default async function DashboardPage() {
  const data = await getWebData()
  const { standings, meta } = data
  
  const PLAYOFF_SPOTS = 7

  return (
    <div>
      <h1>Standings - Week {meta.week}</h1>
      <p style={{ marginBottom: '1rem', color: '#6c7a86' }}>
        Last updated: {new Date(meta.last_updated).toLocaleString()}
      </p>
      <p style={{ marginBottom: '2rem', fontSize: '0.85rem', color: 'var(--color-burnt-orange)', fontWeight: 600 }}>
        🏆 Top {PLAYOFF_SPOTS} teams qualify for playoffs
      </p>

      <div className="card">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: '60px', textAlign: 'center' }}>Rank</th>
              <th>Team</th>
              <th style={{ textAlign: 'center' }}>W</th>
              <th style={{ textAlign: 'center' }}>L</th>
              <th style={{ textAlign: 'center' }}>T</th>
              <th style={{ textAlign: 'center' }}>Record</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((s, idx) => {
              const isFirst = idx === 0
              const inPlayoffs = idx < PLAYOFF_SPOTS
              const isLastPlayoffSpot = idx === PLAYOFF_SPOTS - 1
              
              return (
                <React.Fragment key={s.team}>
                  <tr style={{
                    backgroundColor: inPlayoffs ? 'rgba(165, 184, 132, 0.12)' : 'transparent',
                  }}>
                    <td style={{ textAlign: 'center' }}>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        fontWeight: 800,
                        fontSize: '0.85rem',
                        backgroundColor: isFirst ? 'var(--color-burnt-orange)' : inPlayoffs ? 'var(--color-forest-green)' : 'transparent',
                        color: inPlayoffs ? 'white' : 'var(--color-slate)',
                      }}>
                        {s.rank}
                      </span>
                    </td>
                    <td style={{ fontWeight: 700 }}>
                      <a href={`/teams/${s.team}`} style={{ 
                        color: inPlayoffs ? 'var(--color-dark-teal)' : 'var(--color-slate)',
                        fontWeight: inPlayoffs ? 800 : 600
                      }}>
                        {s.team}
                      </a>
                      {inPlayoffs && (
                        <span style={{
                          marginLeft: '0.5rem',
                          fontSize: '0.7rem',
                          padding: '1px 6px',
                          borderRadius: '4px',
                          backgroundColor: isFirst ? 'var(--color-burnt-orange)' : 'var(--color-forest-green)',
                          color: 'white',
                          fontWeight: 700,
                          verticalAlign: 'middle'
                        }}>
                          {isFirst ? '🥇 1ST' : 'PLAYOFF'}
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: inPlayoffs ? 700 : 400, color: inPlayoffs ? 'var(--color-forest-green)' : 'inherit' }}>{s.wins}</td>
                    <td style={{ textAlign: 'center' }}>{s.losses}</td>
                    <td style={{ textAlign: 'center' }}>{s.ties}</td>
                    <td style={{ textAlign: 'center', fontWeight: 700, color: inPlayoffs ? 'var(--color-dark-teal)' : 'var(--color-slate)' }}>{s.wins}-{s.losses}-{s.ties}</td>
                  </tr>
                  {isLastPlayoffSpot && (
                    <tr>
                      <td colSpan={6} style={{
                        backgroundColor: 'var(--color-burnt-orange)',
                        height: '3px',
                        padding: 0,
                        border: 'none'
                      }} />
                    </tr>
                  )}
                </React.Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
