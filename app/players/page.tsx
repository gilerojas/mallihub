import { getTopPerformers } from '@/lib/server/leaderboards'
import { type TopPlayer } from '@/lib/server/contracts'
import { getLeagueMeta } from '@/lib/server/league'
import { MATCHUP_DATES, MATCHUP_ISO_BOUNDS } from '@/lib/matchupDates'
import WeekSelector from '@/components/WeekSelector'

export default async function PlayersPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined }
}) {
  const meta = await getLeagueMeta()
  const currentLiveWeek = meta?.week || 1

  // Allow URL-based week selection, defaulting to the live week
  const selectedWeek = searchParams.week ? parseInt(searchParams.week as string) : currentLiveWeek
  const availableWeeks = Array.from({ length: 21 }, (_, i) => i + 1)

  const topData = await getTopPerformers(selectedWeek)
  const dateStr = MATCHUP_DATES[selectedWeek] ? ` (${MATCHUP_DATES[selectedWeek]})` : ''

  const renderLeaderboard = (title: string, data: TopPlayer[], formatValue: (v: number) => number | string = (v) => v) => (
    <div style={{ marginBottom: '1.5rem' }}>
      <h3 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.6rem', color: 'var(--color-slate)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{title}</h3>
      {!data || data.length === 0 ? (
        <p style={{ color: 'var(--color-slate)', opacity: 0.5, fontSize: '0.85rem', fontStyle: 'italic' }}>No data yet</p>
      ) : (
        <table className="data-table" style={{ fontSize: '0.9rem' }}>
          <tbody>
            {data.map((p, i) => (
              <tr key={i}>
                <td style={{ width: '30px', fontWeight: 800, color: i === 0 ? 'var(--color-burnt-orange)' : 'var(--color-slate)' }}>{i + 1}</td>
                <td style={{ fontWeight: 600 }}>{p.name}</td>
                <td style={{ color: 'var(--color-slate)', fontSize: '0.8rem', paddingRight: '0.5rem' }}>{p.team}</td>
                <td style={{ textAlign: 'right', fontWeight: 800, color: i === 0 ? 'var(--color-dark-teal)' : 'inherit' }}>{formatValue(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )

  const isEmpty = !topData || (topData.batters.hr.length === 0 && topData.pitchers.k.length === 0)

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
        <h1 style={{ margin: 0 }}>Top Performers</h1>
        <WeekSelector currentWeek={selectedWeek} availableWeeks={availableWeeks} />
      </div>
      <p style={{ color: 'var(--color-slate)', marginBottom: '2rem', fontSize: '0.9rem' }}>
        Matchup {selectedWeek}{dateStr}
      </p>

      {isEmpty ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
          <p style={{ fontSize: '2rem', marginBottom: '1rem' }}>⏳</p>
          <p style={{ fontWeight: 700, color: 'var(--color-dark-teal)', fontSize: '1.1rem' }}>
            No data available yet for this matchup period.
          </p>
          {MATCHUP_ISO_BOUNDS[selectedWeek] && (
            <p style={{ color: 'var(--color-slate)', marginTop: '0.5rem' }}>
              Stats will appear as games are played ({MATCHUP_ISO_BOUNDS[selectedWeek].start} – {MATCHUP_ISO_BOUNDS[selectedWeek].end}).
            </p>
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem' }}>

          {/* BATTING */}
          <div className="card">
            <h2 style={{ color: 'var(--color-burnt-orange)', borderBottom: '2px solid var(--color-warm-cream)', paddingBottom: '0.5rem', marginBottom: '1.5rem' }}>
              Batters
            </h2>
            {renderLeaderboard('Hits (H)', topData.batters.h)}
            {renderLeaderboard('Runs (R)', topData.batters.r)}
            {renderLeaderboard('Home Runs (HR)', topData.batters.hr)}
            {renderLeaderboard('Total Bases (TB)', topData.batters.tb)}
            {renderLeaderboard('Runs Batted In (RBI)', topData.batters.rbi)}
            {renderLeaderboard('Stolen Bases (SB)', topData.batters.sb)}
            {renderLeaderboard('OPS', topData.batters.ops, v => typeof v === 'number' ? v.toFixed(3) : v)}
          </div>

          {/* PITCHING */}
          <div className="card">
            <h2 style={{ color: 'var(--color-forest-green)', borderBottom: '2px solid var(--color-warm-cream)', paddingBottom: '0.5rem', marginBottom: '1.5rem' }}>
              Pitchers
            </h2>
            {renderLeaderboard('Strikeouts (K)', topData.pitchers.k)}
            {renderLeaderboard('Quality Starts (QS)', topData.pitchers.qs)}
            {renderLeaderboard('Wins (W)', topData.pitchers.w)}
            {renderLeaderboard('Saves + Holds (SVHD)', topData.pitchers.svhd)}
            {renderLeaderboard('ERA (Min 5 IP)', topData.pitchers.era, v => typeof v === 'number' ? v.toFixed(2) : v)}
            {renderLeaderboard('WHIP (Min 5 IP)', topData.pitchers.whip, v => typeof v === 'number' ? v.toFixed(2) : v)}
            {renderLeaderboard('K/9 (Min 5 IP)', topData.pitchers.k9, v => typeof v === 'number' ? v.toFixed(1) : v)}
          </div>

        </div>
      )}
    </div>
  )
}
