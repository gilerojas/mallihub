import 'server-only'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let serverClient: SupabaseClient | null = null
let runtimeInfo:
  | {
      projectRef: string | null
      keySource: 'anon'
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

  if (!url || !anonKey) {
    throw new Error(
      'SUPABASE_URL and SUPABASE_ANON_KEY must be set for MalliHub (read-only via RLS). Do not use the service role key in this app.',
    )
  }

  runtimeInfo = {
    projectRef: getProjectRef(url),
    keySource: 'anon' as const,
  }

  return runtimeInfo
}

export function getServerSupabase(): SupabaseClient {
  if (serverClient) return serverClient

  const url = process.env.SUPABASE_URL?.trim()
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim()
  if (!url || !anonKey) {
    throw new Error(
      'SUPABASE_URL and SUPABASE_ANON_KEY must be set for MalliHub data access.',
    )
  }

  serverClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  return serverClient
}
