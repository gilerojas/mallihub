'use client'

import { useState } from 'react'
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
        <h1 className="auth-title">MalliHub</h1>
        <p className="auth-subtitle">
          FantasyXII league hub — enter your password below to open standings, matchups, and rosters.
        </p>
        
        <form onSubmit={handleSubmit} className="auth-form">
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
          
          {error && <p className="error-msg">{error}</p>}
        </form>
      </div>
    </div>
  )
}
