export default function Loading() {
  return (
    <div className="loading-state" role="status" aria-label="Loading">
      <div className="spinner" />
      <span className="text-sm tracking-widest uppercase">Loading...</span>
    </div>
  )
}
