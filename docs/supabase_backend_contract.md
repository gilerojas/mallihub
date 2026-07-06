# Supabase Backend Contract

MalliHub's runtime backend is Supabase. The Next.js app should treat the live `public` schema below as canonical.

## Runtime Tables

### `batting_stats`
- Identity: `id`, `date`, `mlb_id`, `espn_id`, `player_name`
- Fantasy team fields: `team_id`, `team_name`, `team_abbrev`
- MLB team field: `mlb_team`
- Stats used by MalliHub: `ab`, `bb`, `h`, `r`, `hr`, `tb`, `rbi`, `sb`

### `pitching_stats`
- Identity: `id`, `date`, `mlb_id`, `espn_id`, `player_name`
- Fantasy team fields: `team_id`, `team_name`, `team_abbrev`
- MLB team field: `mlb_team`
- Stats used by MalliHub: `ip`, `k`, `qs`, `w`, `svhd`, `er`, `bb`, `h`

### `rosters`
- Identity: `id`, `date`, `team_id`, `espn_id`, `player_name`
- Team fields: `team_id`, `team_name`, `team_abbrev`
- MLB team field: `pro_team`
- Operational role: backfill `team_*` fields onto stats rows when source CSVs omit them

### `web_snapshots`
- Identity: `id`, `week`
- Snapshot fields: `captured_at`, `payload`
- `payload` is the source of truth for standings, matchups, teams, and league metadata shown in the UI

## App Boundaries

- Use server-only Supabase access from `lib/server/*`
- Pages should consume backend service functions, not build Supabase queries inline
- League UI slices (standings, matchups, teams, meta) are loaded through `lib/server/league.ts`, which reads the latest `web_snapshots` row once per cached request
- `web_snapshots.payload` powers dashboard, matchups, and team pages
- Weekly top performers should come from a Supabase RPC when available, with app-side fallback only as a compatibility path
- **Batter Malliscore** (dashboard highlight): weighted z-scores over H, R, HR, TB, RBI, SB, and derived OPS for the matchup window; min 12 PA (`AB+BB`). Implemented in `lib/malliscore.ts`, aligned with `fantasyxii/stats/matchup_mvp.py`. Enriched on the RPC path by aggregating `batting_stats` rows (no separate RPC field yet).

## Operational Notes

- Runtime reads use `SUPABASE_ANON_KEY`
- Pipeline writes use `SUPABASE_SERVICE_ROLE_KEY`
- `web_snapshots.week` should remain uniquely constrained
- The app should never depend on local Python execution or Drive access at request time
