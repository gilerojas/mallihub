'use client'

import { triggerDataRefresh } from '@/app/actions'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

export default function RefreshButton() {
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastRefreshAt, setLastRefreshAt] = useState<string | null>(null)
  const router = useRouter()

  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      const result = await triggerDataRefresh()
      if (result.refreshedAt) {
        setLastRefreshAt(new Date(result.refreshedAt).toLocaleTimeString())
      }
      router.refresh()
    } finally {
      setIsRefreshing(false)
    }
  }

  return (
    <button 
      onClick={handleRefresh}
      disabled={isRefreshing}
      aria-label="Refresh MalliHub data"
      title={
        lastRefreshAt
          ? `Cache cleared; last click ${lastRefreshAt}. Export time only changes after a new upload to Supabase.`
          : 'Revalidate cached data and reload from Supabase'
      }
      className={`flex items-center justify-center p-2 rounded-md bg-text-primary text-white hover:bg-charcoal transition-all active:scale-95 shadow-sm ${isRefreshing ? 'opacity-70 cursor-wait' : ''}`}
    >
      <span className={`material-symbols-outlined text-[20px] ${isRefreshing ? 'animate-spin' : ''}`}>
        refresh
      </span>
    </button>
  )
}
