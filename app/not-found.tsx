import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="not-found-page">
      <h1>404</h1>
      <p className="not-found-subtitle">This page doesn&apos;t exist in the hub.</p>
      <Link href="/dashboard" className="not-found-link">
        Back to Hub
      </Link>
    </div>
  )
}
