import './globals.css'
import type { Metadata, Viewport } from 'next'
import { cookies } from 'next/headers'

import Navbar from '@/components/Navbar'
import {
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

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const isAuth = cookies().has('mallihub_auth')
  const freshness = isAuth
    ? formatWarehouseFreshnessDisplay(await getWarehouseFreshness())
    : null

  return (
    <html lang="en">
      <body>
        <div className="layout-container">
          {isAuth && <Navbar freshness={freshness} />}
          <main className="main-content">
            {children}
          </main>
        </div>
      </body>
    </html>
  )
}
