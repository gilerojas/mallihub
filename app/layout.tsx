import './globals.css'
import type { Metadata, Viewport } from 'next'
import { cookies } from 'next/headers'

import Navbar from '@/components/Navbar'
import {
  formatExportUpdatedForNav,
  formatWarehouseFreshnessDisplay,
  getWarehouseFreshness,
} from '@/lib/server/web-data'

export const metadata: Metadata = {
  title: 'MalliHub | FantasyXII',
  description: 'FantasyXII League Hub',
  icons: {
    icon: '/favicon.ico',
    apple: '/favicon.ico',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#2C3E50',
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const isAuth = cookies().has('mallihub_auth')
  let freshness = null as ReturnType<typeof formatWarehouseFreshnessDisplay> | null
  let exportUpdatedLabel: string | null = null
  if (isAuth) {
    const wh = await getWarehouseFreshness()
    freshness = formatWarehouseFreshnessDisplay(wh)
    exportUpdatedLabel = formatExportUpdatedForNav(wh.payloadLastUpdated)
  }

  return (
    <html lang="en">
      <body>
        <div className="layout-container">
          {isAuth && (
            <Navbar freshness={freshness} exportUpdatedLabel={exportUpdatedLabel} />
          )}
          <main className="main-content">
            {children}
          </main>
        </div>
      </body>
    </html>
  )
}
