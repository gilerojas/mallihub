'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { logoutAction } from '@/lib/auth'
import RefreshButton from '@/components/RefreshButton'

export type NavbarFreshness = { scheduleLine: string; dataLine: string }

export default function Navbar({ freshness, isLive }: { freshness: NavbarFreshness | null, isLive: boolean }) {
  const pathname = usePathname()

  return (
    <>
      <nav className="bg-card-bg-alt/95 backdrop-blur-md border-b border-border-warm sticky top-0 z-50">
        <div className="max-w-screen-xl mx-auto px-4">
          <div className="flex justify-between items-center h-[60px] min-h-[60px] py-2 md:h-16 md:py-0">
            <Link href="/dashboard" className="flex items-center gap-2 hover:opacity-85 transition-opacity" aria-label="Mallitalytics MalliHub dashboard">
              <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg border border-border-warm bg-white shadow-sm">
                <Image
                  src="/logos/mallitalytics-icon.png"
                  alt=""
                  width={40}
                  height={40}
                  className="h-full w-full object-cover"
                />
              </span>
              <span className="hidden sm:flex flex-col leading-none">
                <span className="text-base font-black tracking-tight text-text-primary">Mallitalytics</span>
                <span className="text-[10px] font-black uppercase tracking-wider text-accent-orange">MalliHub</span>
              </span>
            </Link>

            <div className="flex items-center gap-2 sm:gap-3 md:gap-4">
              {isLive && (
                <div className="status-pill status-live px-2 py-1 flex items-center gap-1.5 shadow-sm" aria-label="Live matchup period">
                  <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse"></span>
                  LIVE
                </div>
              )}
              <div className="hidden md:flex flex-col items-end justify-center mr-4">
                {freshness && (
                  <>
                    <div className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">{freshness.scheduleLine}</div>
                    <div className="text-[9px] text-text-secondary/70">{freshness.dataLine}</div>
                  </>
                )}
              </div>
              <RefreshButton />
              <form action={logoutAction}>
                <button type="submit" className="text-text-secondary hover:text-accent-red transition-colors flex items-center justify-center p-2 rounded-md active:scale-95" title="Sign Out" aria-label="Sign out">
                  <span className="material-symbols-outlined">logout</span>
                </button>
              </form>
            </div>
          </div>

          <div className="hidden md:flex gap-2 overflow-x-auto hide-scrollbar border-t border-border-warm/40 pt-1">
            <DesktopTab href="/dashboard" label="Hub" currentPath={pathname} />
            <DesktopTab href="/matchups" label="Matchups" currentPath={pathname} />
            <DesktopTab href="/players" label="Players" currentPath={pathname} />
            <DesktopTab href="/teams" label="Teams" currentPath={pathname} />
          </div>
        </div>
      </nav>

      <nav className="fixed bottom-0 left-0 w-full flex justify-around items-center px-2 py-3 pb-[calc(12px+env(safe-area-inset-bottom))] bg-card-bg-alt/95 backdrop-blur-md border-t border-border-warm z-50 md:hidden">
        <BottomTab href="/dashboard" icon="dashboard" label="Hub" currentPath={pathname} />
        <BottomTab href="/matchups" icon="swap_horiz" label="Matchups" currentPath={pathname} />
        <BottomTab href="/players" icon="leaderboard" label="Players" currentPath={pathname} />
        <BottomTab href="/teams" icon="groups" label="Teams" currentPath={pathname} />
      </nav>
    </>
  )
}

function DesktopTab({ href, label, currentPath }: { href: string, label: string, currentPath: string }) {
  const active = currentPath.startsWith(href)
  return (
    <Link 
      href={href} 
      className={`px-3 py-3 text-sm font-bold whitespace-nowrap transition-colors relative rounded-t-md ${active ? 'text-text-primary' : 'text-text-secondary hover:text-text-primary hover:bg-page-bg/55'}`}
    >
      {label}
      {active && <div className="absolute bottom-0 left-3 right-3 h-[3px] bg-accent-orange rounded-t-sm" />}
    </Link>
  )
}

function BottomTab({ href, icon, label, currentPath }: { href: string, icon: string, label: string, currentPath: string }) {
  const active = currentPath.startsWith(href)
  return (
    <Link 
      href={href} 
      className={`flex min-w-[72px] flex-col items-center justify-center py-1.5 px-3 rounded-lg transition-all active:scale-95 ${active ? 'text-accent-green bg-accent-green/10 shadow-sm' : 'text-text-secondary hover:text-text-primary'}`}
    >
      <span className="material-symbols-outlined text-[24px]" style={{ fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0" }}>{icon}</span>
      <span className="text-[10px] font-bold tracking-wide mt-1">{label}</span>
    </Link>
  )
}
