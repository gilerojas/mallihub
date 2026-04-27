'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { MATCHUP_DATES } from '@/lib/matchupDates'

export default function WeekSelector({ currentWeek, availableWeeks }: { currentWeek: number, availableWeeks: number[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const navigateToWeek = (week: number) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('week', week.toString())
    router.push(`${pathname}?${params.toString()}`)
  }

  const sortedWeeks = [...availableWeeks].sort((a, b) => a - b)
  const minWeek = sortedWeeks[0]
  const maxWeek = sortedWeeks[sortedWeeks.length - 1]

  const isPrevDisabled = currentWeek <= minWeek
  const isNextDisabled = currentWeek >= maxWeek

  return (
    <div className="flex items-center justify-between w-full md:w-auto bg-card-bg-alt px-4 py-2 rounded-xl border border-border-warm shadow-sm mb-6">
      <button 
        onClick={() => !isPrevDisabled && navigateToWeek(currentWeek - 1)}
        disabled={isPrevDisabled}
        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${isPrevDisabled ? 'opacity-30 cursor-not-allowed text-text-secondary' : 'hover:bg-page-bg text-text-primary active:scale-95'}`}
      >
        <span className="material-symbols-outlined">chevron_left</span>
      </button>

      <div className="flex flex-col items-center justify-center px-6">
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-text-secondary mb-0.5">CURRENT PERIOD</span>
        <span className="text-xl font-black text-text-primary">Week {currentWeek}</span>
      </div>

      <button 
        onClick={() => !isNextDisabled && navigateToWeek(currentWeek + 1)}
        disabled={isNextDisabled}
        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${isNextDisabled ? 'opacity-30 cursor-not-allowed text-text-secondary' : 'hover:bg-page-bg text-text-primary active:scale-95'}`}
      >
        <span className="material-symbols-outlined">chevron_right</span>
      </button>
    </div>
  )
}
