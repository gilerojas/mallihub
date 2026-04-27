import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="error-page">
      <div className="card-highlight text-center max-w-md w-full">
        <span className="material-symbols-outlined text-6xl text-text-secondary mb-4">search_off</span>
        <h1 className="text-3xl font-black text-text-primary mb-2">404</h1>
        <p className="text-text-secondary mb-8 font-semibold">
          This page doesn&apos;t exist in the hub.
        </p>
        <Link href="/dashboard" className="auth-button inline-block">
          Back to Hub
        </Link>
      </div>
    </div>
  )
}
