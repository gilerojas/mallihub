import 'server-only'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let serverClient: SupabaseClient | null = null
let runtimeInfo:
  | {
      projectRef: string | null
      keySource: 'service_role' | 'anon'
    }
  | null = null

function getProjectRef(url: string): string | null {
  try {
    return new URL(url).hostname.split('.')[0] ?? null
  } catch {
    return null
  }
}

export function getServerSupabaseRuntimeInfo() {
  if (runtimeInfo) return runtimeInfo

  const url = process.env.SUPABASE_URL?.trim()
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim()
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  const keySource = serviceRoleKey ? 'service_role' : 'anon'
  const key = serviceRoleKey ?? anonKey

  if (!url || !key) {
    throw new Error(
      'SUPABASE_URL and either SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY must be set for MalliHub data access.',
    )
  }

  runtimeInfo = {
    projectRef: getProjectRef(url),
    keySource,
  }

  return runtimeInfo
}

export function getServerSupabase(): SupabaseClient {
  if (serverClient) return serverClient

  const url = process.env.SUPABASE_URL?.trim()
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim()
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  const key = serviceRoleKey ?? anonKey
  if (!url || !key) {
    throw new Error(
      'SUPABASE_URL and either SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY must be set for MalliHub data access.',
    )
  }

  serverClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  return serverClient
}
