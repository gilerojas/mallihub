import './globals.css'
import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import Navbar from '@/components/Navbar'

export const metadata: Metadata = {
  title: 'MalliHub | FantasyXII',
  description: 'FantasyXII League Hub',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const isAuth = cookies().has('mallihub_auth')

  return (
    <html lang="en">
      <body>
        <div className="layout-container">
          {isAuth && <Navbar />}
          <main className="main-content">
            {children}
          </main>
        </div>
      </body>
    </html>
  )
}
