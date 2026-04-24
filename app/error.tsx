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
      <h1>Something went wrong</h1>
      <p className="error-page-message">
        {error.message || 'An unexpected error occurred while loading this page.'}
      </p>
      <div className="error-page-actions">
        <button type="button" className="auth-button" onClick={() => reset()}>
          Try again
        </button>
        <Link href="/dashboard" className="error-page-secondary-link">
          Hub home
        </Link>
      </div>
    </div>
  )
}
