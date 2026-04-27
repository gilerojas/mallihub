import React from 'react'

import { getLeagueMeta, getStandings, getTeams } from '@/lib/server/league'
import { getLatestSnapshotDiagnostics } from '@/lib/server/web-data'

export default async function DashboardPage() {
  const [standings, meta, teams] = await Promise.all([getStandings(), getLeagueMeta(), getTeams()])
  
  const PLAYOFF_SPOTS = 7

  if (!meta) {
    const diagnostics = await getLatestSnapshotDiagnostics()

    return (
      <div className="card" style={{ maxWidth: '560px' }}>
        <h1 style={{ marginTop: 0 }}>Standings</h1>
        <p style={{ color: 'var(--color-slate)', lineHeight: 1.5 }}>
          No league snapshot is loaded yet. MalliHub reads the latest row from{' '}
          <code style={{ fontSize: '0.85em' }}>public.web_snapshots</code> in Supabase.
        </p>
        <p style={{ color: 'var(--color-slate)', lineHeight: 1.5 }}>
          Run the FantasyXII sync that uploads <code style={{ fontSize: '0.85em' }}>web_data</code>{' '}
          (or insert a row with a non-null <code style={{ fontSize: '0.85em' }}>payload</code>), then refresh.
        </p>
        <div
          style={{
            marginTop: '1rem',
            padding: '0.9rem 1rem',
            borderRadius: '10px',
            background: 'rgba(44, 62, 80, 0.05)',
            fontSize: '0.9rem',
            color: 'var(--color-slate)',
          }}
        >
          <strong style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--color-dark-teal)' }}>
            Runtime diagnostics
          </strong>
          <div>Project: {diagnostics.projectRef ?? 'unknown'}</div>
          <div>Credential: {diagnostics.keySource}</div>
          <div>Latest visible week: {diagnostics.latestVisibleWeek ?? 'none'}</div>
          <div>Payload visible: {diagnostics.hasPayload ? 'yes' : 'no'}</div>
          <div>Issue: {diagnostics.error ?? diagnostics.issue}</div>
        </div>
      </div>
    )
  }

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
                        {teams[s.team]?.name || s.team} <span style={{fontSize: '0.75rem', opacity: 0.6}}>({teams[s.team]?.abbrev || s.team})</span>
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
