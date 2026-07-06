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
        <div className="mx-auto mb-5 flex h-28 w-full max-w-[260px] items-center justify-center overflow-hidden rounded-lg border border-border-warm bg-white shadow-sm">
          <Image
            src="/logos/mallitalytics-horizontal.png"
            alt="Mallitalytics"
            width={260}
            height={173}
            className="h-full w-full object-contain"
            priority
          />
        </div>
        <h1 className="text-4xl font-black text-text-primary tracking-tight mb-2">Malli<span className="text-accent-orange">Hub</span></h1>
        <p className="text-text-secondary mb-8 text-sm">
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
          
          {error && <p className="text-accent-red text-sm font-semibold mt-2">{error}</p>}
        </form>
      </div>
    </div>
  )
}
