import { getTeams } from '@/lib/server/league'
import Link from 'next/link'

export default async function TeamsPage() {
  const teams = await getTeams()
  const entries = Object.entries(teams)

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center mb-8">
        <span className="text-label-caps uppercase tracking-widest text-text-secondary mb-1">MALLIHUB DIRECTORY</span>
        <h1 className="text-3xl font-black text-text-primary mb-0">League Teams</h1>
      </div>

      {entries.length === 0 && (
        <p className="text-text-secondary text-center">
          No team data yet. Load a <code className="text-xs bg-page-bg px-1 py-0.5 rounded">web_snapshots</code> payload from Supabase to populate this page.
        </p>
      )}
      
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {entries.map(([abbrev, team]) => (
          <Link key={abbrev} href={`/teams/${abbrev}`} className="block h-full group">
            <div className="card-highlight h-full flex items-center gap-4 border-border-warm bg-card-bg-alt">
              <div className="bg-accent-green/10 w-12 h-12 rounded-xl flex items-center justify-center font-black text-accent-green text-sm transition-transform group-hover:scale-105 group-hover:bg-accent-green/20">
                {abbrev}
              </div>
              <div className="flex flex-col">
                <h3 className="font-bold text-text-primary m-0 leading-tight group-hover:text-accent-green transition-colors">{team.name}</h3>
                <p className="text-text-secondary text-xs mt-1 font-semibold opacity-80">{team.owner}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
