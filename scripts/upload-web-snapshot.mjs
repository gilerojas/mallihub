/**
 * Upsert public.web_snapshots from a local JSON file (e.g. web_data.json).
 *
 * Requires the service role — anon key cannot insert (RLS: SELECT only for anon).
 *
 * Usage:
 *   SUPABASE_URL="https://....supabase.co" SUPABASE_SERVICE_ROLE_KEY="eyJ..." \
 *     node scripts/upload-web-snapshot.mjs [path/to/file.json]
 *
 * Optional: put SUPABASE_SERVICE_ROLE_KEY in .env.local (not committed); load before run:
 *   set -a && source .env.local && set +a && node scripts/upload-web-snapshot.mjs
 */

import { createClient } from '@supabase/supabase-js'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')

function loadDotEnvLocal() {
  const p = path.join(root, '.env.local')
  if (!fs.existsSync(p)) return
  const text = fs.readFileSync(p, 'utf8')
  for (const line of text.split('\n')) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    const key = t.slice(0, i).trim()
    let val = t.slice(i + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if (process.env[key] === undefined) process.env[key] = val
  }
}

loadDotEnvLocal()

const url = process.env.SUPABASE_URL?.trim()
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()

if (!url || !serviceKey) {
  console.error(
    'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.\n' +
      'Add the service role key to .env.local (local only) or export both vars for this command.',
  )
  process.exit(1)
}

const fileArg = process.argv[2] || 'web_data.json'
const abs = path.isAbsolute(fileArg) ? fileArg : path.join(root, fileArg)

if (!fs.existsSync(abs)) {
  console.error('File not found:', abs)
  process.exit(1)
}

const payload = JSON.parse(fs.readFileSync(abs, 'utf8'))
const week = payload?.meta?.week
if (typeof week !== 'number' || !Number.isFinite(week)) {
  console.error('Invalid payload: expected payload.meta.week to be a number')
  process.exit(1)
}

const sb = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const { error } = await sb
  .from('web_snapshots')
  .upsert(
    { week, payload, captured_at: new Date().toISOString() },
    { onConflict: 'week' },
  )

if (error) {
  console.error('Supabase upsert failed:', error.message)
  process.exit(1)
}

console.log(`Upserted web_snapshots for week ${week} from ${path.relative(root, abs)}`)
