import { getTeams } from '@/lib/server/league'
import Link from 'next/link'

export default async function TeamsPage() {
  const teams = await getTeams()
  const entries = Object.entries(teams)

  return (
    <div>
      <h1>League Teams</h1>

      {entries.length === 0 && (
        <p style={{ color: 'var(--color-slate)', lineHeight: 1.5 }}>
          No team data yet. Load a <code style={{ fontSize: '0.85em' }}>web_snapshots</code> payload from Supabase to populate this page.
        </p>
      )}
      
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem' }}>
        {entries.map(([abbrev, team]) => (
          <Link key={abbrev} href={`/teams/${abbrev}`}>
            <div className="card" style={{ cursor: 'pointer', transition: 'transform 0.2s' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ 
                  backgroundColor: 'var(--color-bg)', 
                  width: '50px', height: '50px', 
                  borderRadius: '8px', 
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 800, color: 'var(--color-green)'
                }}>
                  {abbrev}
                </div>
                <div>
                  <h3 style={{ fontWeight: 700, margin: 0 }}>{team.name}</h3>
                  <p style={{ color: '#6c7a86', fontSize: '0.9rem', margin: 0 }}>{team.owner}</p>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
