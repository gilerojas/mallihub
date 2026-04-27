'use server'

import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'

const AUTH_COOKIE = 'mallihub_auth'
const MAX_FAILURES = 5
const LOCKOUT_MS = 60_000

type RateEntry = { failures: number; lockedUntil: number }
const loginAttempts = new Map<string, RateEntry>()

function getClientIp(): string {
  const h = headers()
  const xf = h.get('x-forwarded-for')
  if (xf) {
    return xf.split(',')[0]?.trim() || 'unknown'
  }
  return h.get('x-real-ip')?.trim() || 'unknown'
}

function checkRateLimit(ip: string): { ok: true } | { ok: false; error: string } {
  const now = Date.now()
  const entry = loginAttempts.get(ip) ?? { failures: 0, lockedUntil: 0 }
  if (entry.lockedUntil > now) {
    const sec = Math.ceil((entry.lockedUntil - now) / 1000)
    return { ok: false, error: `Too many attempts. Try again in ${sec}s.` }
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
    entry.failures = 0
    entry.lockedUntil = 0
  }
  loginAttempts.set(ip, entry)
  return { ok: true }
}

function recordFailure(ip: string) {
  const now = Date.now()
  const entry = loginAttempts.get(ip) ?? { failures: 0, lockedUntil: 0 }
  entry.failures += 1
  if (entry.failures >= MAX_FAILURES) {
    entry.lockedUntil = now + LOCKOUT_MS
    entry.failures = 0
  }
  loginAttempts.set(ip, entry)
}

function clearFailures(ip: string) {
  loginAttempts.delete(ip)
}

function isPasswordConfigured(): { ok: true } | { ok: false; error: string } {
  const pwd = process.env.PASSWORD ?? ''
  if (process.env.NODE_ENV === 'production') {
    if (!pwd || pwd.length < 16) {
      return { ok: false, error: 'Server misconfigured.' }
    }
  } else if (!pwd) {
    return { ok: false, error: 'Set PASSWORD in .env.local for local development.' }
  }
  return { ok: true }
}

export async function loginAction(formData: FormData) {
  const cfg = isPasswordConfigured()
  if (!cfg.ok) {
    return { success: false, error: cfg.error }
  }

  const ip = getClientIp()
  const limit = checkRateLimit(ip)
  if (!limit.ok) {
    return { success: false, error: limit.error }
  }

  const password = (formData.get('password') as string) ?? ''
  const expected = process.env.PASSWORD ?? ''

  if (password === expected) {
    const secure =
      process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'

    cookies().set(AUTH_COOKIE, 'true', {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/',
    })
    clearFailures(ip)
    return { success: true }
  }

  recordFailure(ip)
  return { success: false, error: 'Invalid password' }
}

export async function logoutAction() {
  cookies().delete({ name: AUTH_COOKIE, path: '/' })
  redirect('/login')
}
