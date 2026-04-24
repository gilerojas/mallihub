'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { logoutAction } from '@/lib/auth'
import RefreshButton from '@/components/RefreshButton'

export type NavbarFreshness = { scheduleLine: string; dataLine: string }

export default function Navbar({
  freshness,
  exportUpdatedLabel,
}: {
  freshness: NavbarFreshness | null
  exportUpdatedLabel: string | null
}) {
  const pathname = usePathname()

  return (
    <nav className="navbar">
      <div className="nav-top">
        <Link href="/dashboard" className="nav-brand" aria-label="MalliHub — go to league hub">
          Malli<span>Hub</span>
        </Link>
        <div style={{ padding: '0 1rem', display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          {freshness && (
            <div className="nav-freshness">
              <div className="nav-freshness-title">League</div>
              <div className="nav-freshness-schedule">{freshness.scheduleLine}</div>
              <div className="nav-freshness-data">{freshness.dataLine}</div>
              {exportUpdatedLabel && (
                <div className="nav-freshness-export">{exportUpdatedLabel}</div>
              )}
            </div>
          )}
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
          Hub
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
