'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { loginAction } from '@/lib/auth'

export default function LoginPage() {
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    
    const formData = new FormData(e.currentTarget)
    const result = await loginAction(formData)
    
    if (result.success) {
      router.push('/dashboard')
    } else {
      setError(result.error || 'Authentication failed')
      setIsLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-card-brand">
          <Image
            src="/logos/mallitalytics-horizontal.png"
            alt="Mallitalytics"
            width={320}
            height={213}
            className="mx-auto h-auto w-full"
            priority
          />
        </div>
        <div className="auth-card-body">
          <h1 className="mb-2 text-3xl font-black tracking-tight text-text-primary">
            Malli<span className="text-accent-orange">Hub</span>
          </h1>
          <p className="mb-6 text-sm leading-relaxed text-text-secondary">
            FantasyXII league hub by Mallitalytics. Enter your password below to open standings, matchups, and rosters.
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <input
              type="password"
              name="password"
              placeholder="League Password"
              className="auth-input"
              required
            />
            <button type="submit" className="auth-button" disabled={isLoading}>
              {isLoading ? 'Accessing...' : 'Enter Hub'}
            </button>

            {error && <p className="mt-2 text-sm font-semibold text-accent-red">{error}</p>}
          </form>
        </div>
      </div>
    </div>
  )
}
