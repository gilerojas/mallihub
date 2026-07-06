'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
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
    <div className="flex items-center justify-between w-full max-w-[520px] md:w-auto bg-card-bg-alt px-3 py-2 rounded-lg border border-border-warm/80 shadow-sm mb-6">
      <button 
        onClick={() => !isPrevDisabled && navigateToWeek(currentWeek - 1)}
        disabled={isPrevDisabled}
        aria-label="Previous week"
        className={`w-10 h-10 rounded-md flex items-center justify-center transition-all ${isPrevDisabled ? 'opacity-30 cursor-not-allowed text-text-secondary' : 'hover:bg-page-bg text-text-primary active:scale-95'}`}
      >
        <span className="material-symbols-outlined">chevron_left</span>
      </button>

      <div className="flex flex-col items-center justify-center px-6">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-text-secondary mb-0.5">Current Period</span>
        <span className="text-xl font-black text-text-primary">Week {currentWeek}</span>
      </div>

      <button 
        onClick={() => !isNextDisabled && navigateToWeek(currentWeek + 1)}
        disabled={isNextDisabled}
        aria-label="Next week"
        className={`w-10 h-10 rounded-md flex items-center justify-center transition-all ${isNextDisabled ? 'opacity-30 cursor-not-allowed text-text-secondary' : 'hover:bg-page-bg text-text-primary active:scale-95'}`}
      >
        <span className="material-symbols-outlined">chevron_right</span>
      </button>
    </div>
  )
}
