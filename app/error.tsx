'use client'

import { useEffect } from 'react'
import Link from 'next/link'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="error-page">
      <div className="card-highlight text-center max-w-md w-full">
        <span className="material-symbols-outlined text-6xl text-accent-red mb-4">error</span>
        <h1 className="text-2xl font-black text-text-primary mb-2">Something went wrong</h1>
        <p className="text-text-secondary mb-8">
          {error.message || 'An unexpected error occurred while loading this page.'}
        </p>
        <div className="flex flex-col gap-3">
          <button type="button" className="auth-button" onClick={() => reset()}>
            Try again
          </button>
          <Link href="/dashboard" className="text-text-secondary hover:text-accent-orange font-bold text-sm transition-colors">
            Return to Hub
          </Link>
        </div>
      </div>
    </div>
  )
}
