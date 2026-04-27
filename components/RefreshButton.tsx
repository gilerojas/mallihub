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
      title={
        lastRefreshAt
          ? `Cache cleared; last click ${lastRefreshAt}. Export time only changes after a new upload to Supabase.`
          : 'Revalidate cached data and reload from Supabase'
      }
      style={{
        padding: '0.5rem 1rem',
        borderRadius: '8px',
        backgroundColor: 'var(--color-dark-teal)',
        border: 'none',
        color: 'white',
        fontWeight: 800,
        fontSize: '0.8rem',
        cursor: isRefreshing ? 'wait' : 'pointer',
        boxShadow: '0 2px 5px rgba(0,0,0,0.1)',
        opacity: isRefreshing ? 0.7 : 1,
        transition: 'all 0.2s ease',
        marginLeft: 'auto'
      }}
    >
      {isRefreshing ? 'SYNCING...' : lastRefreshAt ? `REFRESH (${lastRefreshAt})` : 'REFRESH DATA'}
    </button>
  )
}
