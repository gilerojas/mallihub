const THIRD_OUTS_EPS = 1e-3

/**
 * One pitching line's IP → integer outs.
 *
 * - Supabase / sync: floats that are exact multiples of ⅓ (from Python ``_ip_to_float``).
 * - CSV: baseball strings ``6.1`` / ``0.2``.
 * - Legacy floats where the first fractional *decimal* digit is outs mod 3 (``6.1`` ≈ one out).
 */
export function pitchingIpRowToOuts(value: number | string | null | undefined): number {
  if (value === null || value === undefined) return 0
  if (typeof value === 'string') {
    const s = value.trim()
    if (!s || s === '0' || s.toLowerCase() === 'nan') return 0
    const m = /^(\d+)(?:\.([0-2])(?:\d*)?)?$/.exec(s)
    if (m) {
      const whole = parseInt(m[1], 10) || 0
      const partial = m[2] !== undefined ? parseInt(m[2], 10) : 0
      if (partial >= 0 && partial <= 2) {
        return whole * 3 + partial
      }
    }
    const n = parseFloat(s)
    return Number.isFinite(n) ? pitchingIpRowToOuts(n) : 0
  }
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return 0
  const scaled = n * 3
  const roundedThirds = Math.round(scaled)
  if (Math.abs(scaled - roundedThirds) < THIRD_OUTS_EPS) {
    return roundedThirds
  }
  const whole = Math.floor(n + THIRD_OUTS_EPS)
  const frac = n - whole
  const tenths = Math.round(frac * 10)
  if (tenths >= 0 && tenths <= 2) {
    return whole * 3 + tenths
  }
  return Math.max(0, roundedThirds)
}

/** Decimal innings (``outs / 3``) for rate stats — uses exact outs, not float baseball encoding. */
export function outsToDecimalIp(outs: number): number {
  return outs > 0 ? outs / 3 : 0
}
