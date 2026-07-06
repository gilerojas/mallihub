import './globals.css'
import type { Metadata } from 'next'
import { cookies } from 'next/headers'

import Navbar from '@/components/Navbar'
import {
  formatWarehouseFreshnessDisplay,
  getWarehouseFreshness,
} from '@/lib/server/web-data'
import { getLeagueMeta } from '@/lib/server/league'
import { getMatchupWeekPhase } from '@/lib/matchupDates'

export const metadata: Metadata = {
  title: 'Mallitalytics | MalliHub',
  description: 'FantasyXII League Hub by Mallitalytics',
  icons: { icon: '/logos/mallitalytics-icon.png', apple: '/logos/mallitalytics-icon.png' },
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const isAuth = cookies().has('mallihub_auth')

  let freshness = null
  let isLive = false
  if (isAuth) {
    const [f, meta] = await Promise.all([
      getWarehouseFreshness().then(formatWarehouseFreshnessDisplay),
      getLeagueMeta(),
    ])
    freshness = f
    if (meta) {
      isLive = getMatchupWeekPhase(meta.week) === 'ongoing'
    }
  }

  return (
    <html lang="en">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet" />
      </head>
      <body>
        {isAuth && <Navbar freshness={freshness} isLive={isLive} />}
        <main className={`max-w-screen-xl mx-auto w-full px-4 py-6 ${isAuth ? 'pb-24 md:pb-6' : ''}`}>
          {children}
        </main>
      </body>
    </html>
  )
}
