'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { logoutAction } from '@/lib/auth'
import RefreshButton from '@/components/RefreshButton'

export default function Navbar() {
  const pathname = usePathname()

  return (
    <nav className="navbar">
      <div className="nav-top">
        <div className="nav-brand">
          Malli<span>Hub</span>
        </div>
        <div style={{ padding: '0 1rem', display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <RefreshButton />
          <form action={logoutAction}>
            <button type="submit" className="logout-btn">
              Sign Out
            </button>
          </form>
        </div>
      </div>

      <div className="tab-container">
        <Link href="/dashboard" className={`nav-tab ${pathname.startsWith('/dashboard') ? 'active' : ''}`}>
          Standings
        </Link>
        <Link href="/matchups" className={`nav-tab ${pathname.startsWith('/matchups') ? 'active' : ''}`}>
          Matchups
        </Link>
        <Link href="/players" className={`nav-tab ${pathname.startsWith('/players') ? 'active' : ''}`}>
          Players
        </Link>
        <Link href="/teams" className={`nav-tab ${pathname.startsWith('/teams') ? 'active' : ''}`}>
          Teams
        </Link>
      </div>
    </nav>
  )
}
