import React from 'react'
import { getLeagueMeta, getMatchupWeeksSorted } from '@/lib/server/league'
import { getTopPerformers } from '@/lib/server/leaderboards'
import WeekSelector from '@/components/WeekSelector'
import { MATCHUP_CATEGORY_ORDER } from '@/lib/server/contracts'

export default async function PlayersPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined }
}) {
  const [meta, availableWeeks] = await Promise.all([
    getLeagueMeta(),
    getMatchupWeeksSorted(),
  ])

  const fromParam = searchParams.week ? parseInt(searchParams.week as string, 10) : NaN
  const selectedWeek = Number.isFinite(fromParam) ? fromParam : meta?.week ?? 1

  const topPerformers = await getTopPerformers(selectedWeek)

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center">
        {availableWeeks.length > 0 && <WeekSelector currentWeek={selectedWeek} availableWeeks={availableWeeks} />}
      </div>

      {!meta && (
        <p className="text-text-secondary">
          No league snapshot in Supabase yet — player leaderboards will appear after you upload{' '}
          <code className="text-xs bg-page-bg px-1 py-0.5 rounded">web_snapshots</code> via the sync pipeline.
        </p>
      )}

      {meta && !topPerformers && (
        <div className="text-center py-12 bg-card-bg-alt rounded-xl border border-border-warm shadow-sm">
          <p className="text-text-secondary font-bold">Week {selectedWeek} hasn&apos;t started yet.</p>
          <p className="text-text-secondary/70 text-sm mt-1">Leaderboards will populate after games are played.</p>
        </div>
      )}

      {topPerformers && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Batting Section */}
          <div className="space-y-6">
            <h2 className="text-accent-orange uppercase tracking-widest text-sm font-black border-b-2 border-accent-orange/20 pb-2 flex items-center gap-2">
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>sports_baseball</span>
              Batting Leaders
            </h2>
            
            <div className="space-y-6">
              {MATCHUP_CATEGORY_ORDER.map((catKey) => {
                const lowerKey = catKey.toLowerCase()
                // @ts-expect-error - dynamic key access
                const list = topPerformers.batters[lowerKey]
                if (!list || list.length === 0) return null
                
                return (
                  <div key={`bat-${catKey}`} className="card p-0 overflow-hidden border border-border-warm">
                    <div className="bg-card-bg-alt px-4 py-2 border-b border-border-warm/50">
                      <h3 className="text-xs font-black text-text-primary">{catKey}</h3>
                    </div>
                    <div className="bg-card-bg-alt">
                      {list.map((p: { name: string, team: string, value: number }, idx: number) => {
                        let rankClass = "rank-pill-default"
                        if (idx === 0) rankClass = "rank-pill-first"
                        else if (idx < 3) rankClass = "rank-pill-playoff"

                        return (
                          <div key={idx} className="flex items-center px-4 py-2.5 border-b border-page-bg last:border-b-0 hover:bg-page-bg transition-colors">
                            <span className={`rank-pill ${rankClass} scale-90`}>{idx + 1}</span>
                            <div className="ml-3 flex-1 flex flex-col sm:flex-row sm:items-center justify-between">
                              <div className="font-bold text-text-primary text-sm line-clamp-1">{p.name} <span className="text-[10px] font-bold text-text-secondary ml-1 bg-page-bg px-1.5 py-0.5 rounded">{p.team}</span></div>
                              <div className="font-mono font-bold text-text-primary text-sm mt-0.5 sm:mt-0">{catKey === 'OPS' ? p.value.toFixed(3) : p.value}</div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Pitching Section */}
          <div className="space-y-6">
            <h2 className="text-accent-green uppercase tracking-widest text-sm font-black border-b-2 border-accent-green/20 pb-2 flex items-center gap-2">
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>sports_baseball</span>
              Pitching Leaders
            </h2>
            
            <div className="space-y-6">
              {MATCHUP_CATEGORY_ORDER.map((catKey) => {
                let lowerKey = catKey.toLowerCase()
                if (lowerKey === 'k/9') lowerKey = 'k9'
                
                // @ts-expect-error - dynamic key access
                const list = topPerformers.pitchers[lowerKey]
                if (!list || list.length === 0) return null
                
                return (
                  <div key={`pit-${catKey}`} className="card p-0 overflow-hidden border border-border-warm">
                    <div className="bg-card-bg-alt px-4 py-2 border-b border-border-warm/50">
                      <h3 className="text-xs font-black text-text-primary">{catKey}</h3>
                    </div>
                    <div className="bg-card-bg-alt">
                      {list.map((p: { name: string, team: string, value: number }, idx: number) => {
                        let rankClass = "rank-pill-default"
                        if (idx === 0) rankClass = "rank-pill-first"
                        else if (idx < 3) rankClass = "rank-pill-playoff"

                        return (
                          <div key={idx} className="flex items-center px-4 py-2.5 border-b border-page-bg last:border-b-0 hover:bg-page-bg transition-colors">
                            <span className={`rank-pill ${rankClass} scale-90`}>{idx + 1}</span>
                            <div className="ml-3 flex-1 flex flex-col sm:flex-row sm:items-center justify-between">
                              <div className="font-bold text-text-primary text-sm line-clamp-1">{p.name} <span className="text-[10px] font-bold text-text-secondary ml-1 bg-page-bg px-1.5 py-0.5 rounded">{p.team}</span></div>
                              <div className="font-mono font-bold text-text-primary text-sm mt-0.5 sm:mt-0">{['ERA', 'WHIP', 'K/9'].includes(catKey) ? p.value.toFixed(2) : p.value}</div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
