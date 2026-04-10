'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { MATCHUP_DATES } from '@/lib/matchupDates'

export default function WeekSelector({ currentWeek, availableWeeks }: { currentWeek: number, availableWeeks: number[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const handleWeekChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newWeek = e.target.value
    const params = new URLSearchParams(searchParams.toString())
    params.set('week', newWeek)
    router.push(`${pathname}?${params.toString()}`)
  }

  return (
    <div style={{ marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
      <label htmlFor="week-select" style={{ fontWeight: 600, color: 'var(--color-slate)' }}>Filter Schedule:</label>
      <select 
        id="week-select"
        value={currentWeek} 
        onChange={handleWeekChange}
        style={{
          padding: '0.5rem 1rem',
          borderRadius: '8px',
          border: '1px solid #dcd7d0',
          backgroundColor: 'white',
          fontSize: '1rem',
          fontWeight: 600,
          color: 'var(--color-dark-teal)',
          outline: 'none',
          cursor: 'pointer'
        }}
      >
        {availableWeeks.map(w => {
          const dateStr = MATCHUP_DATES[w] ? ` (${MATCHUP_DATES[w]})` : ''
          return (
            <option key={w} value={w}>Matchup {w}{dateStr}</option>
          )
        })}
      </select>
    </div>
  )
}
