import { getTeams } from '@/lib/server/league'
import Link from 'next/link'

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter((w) => w.length > 0)
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase()
}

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
        {entries.map(([id, team]) => {
          const displayTag = team.abbrev || getInitials(team.name)
          return (
            <Link key={id} href={`/teams/${id}`} className="block h-full group">
              <div className="card-highlight h-full flex items-center gap-4 border-border-warm bg-card-bg-alt">
                {/* Avatar */}
                <div className="w-14 h-14 shrink-0 rounded-xl flex items-center justify-center leading-none bg-accent-green/10 text-accent-green group-hover:bg-accent-green/20 transition-all group-hover:scale-105">
                  <span className="font-black text-xs tracking-tight text-center px-1">
                    {displayTag}
                  </span>
                </div>
                <div className="flex flex-col min-w-0">
                  <h3 className="font-bold text-text-primary m-0 leading-tight group-hover:text-accent-green transition-colors line-clamp-2">
                    {team.name}
                  </h3>
                  <p className="text-text-secondary text-xs mt-1 font-semibold opacity-80 truncate">{team.owner}</p>
                  {team.record && (
                    <span className="text-[10px] font-black font-mono text-text-secondary/60 mt-1">{team.record}</span>
                  )}
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
