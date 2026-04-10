'use client'

import { triggerDataRefresh } from '@/app/actions'
import { useState } from 'react'

export default function RefreshButton() {
  const [isRefreshing, setIsRefreshing] = useState(false)

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await triggerDataRefresh()
    setIsRefreshing(false)
  }

  return (
    <button 
      onClick={handleRefresh}
      disabled={isRefreshing}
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
      {isRefreshing ? 'SYNCING...' : 'REFRESH DATA'}
    </button>
  )
}
