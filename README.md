# MalliHub

The website for my fantasy baseball league in the 2026 season: standings, weekly matchups, team pages and player leaderboards behind a shared league password. Built with Next.js and Supabase, deployed on Vercel. The data comes from [FantasyXII](https://github.com/gilerojas/fantasyXII), the pipeline that pulls the league from ESPN every day.

**Status:** the season is over. League data files were removed from this repo's history to keep members' information private.

## Runtime Backend

- The app reads standings, matchups, and team metadata from `public.web_snapshots.payload`
- Weekly player leaderboards come from Supabase warehouse tables and prefer the `get_weekly_top_performers` RPC
- The canonical live warehouse contract is documented in `docs/supabase_backend_contract.md`
- Runtime reads use **`SUPABASE_URL` + `SUPABASE_ANON_KEY` only** (RLS read policies). Never deploy the service-role key to Vercel.

## Environment variables

Copy [`.env.example`](./.env.example) to `.env.local` and fill in:

| Variable | Required | Notes |
|----------|----------|--------|
| `PASSWORD` | Yes | Shared league gate; **≥16 characters in production** |
| `SUPABASE_URL` | Yes | Project URL |
| `SUPABASE_ANON_KEY` | Yes | Dashboard → API → `anon` `public` |

## Getting Started

Run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the app.

## Supabase Migrations

Apply these migrations to the linked Supabase project for the full backend experience:

- `supabase/migrations/20260413110000_web_snapshots_week_unique.sql`
- `supabase/migrations/20260413140000_backfill_stats_teams_from_rosters.sql`
- `supabase/migrations/20260413145000_live_warehouse_contract.sql`
- `supabase/migrations/20260413150000_backend_read_models.sql`
- `supabase/migrations/20260419120000_mallihub_rls_anon_read_hardening.sql` — RLS + anon `SELECT` (required before using only the anon key on Vercel)

The app will fall back gracefully if the new read RPCs are not deployed yet, but performance and freshness metadata are best once they are applied.

### How to apply them

**Option A — Supabase Dashboard (no CLI)**

1. Open your project in [Supabase](https://supabase.com/dashboard).
2. Go to **SQL** → **New query**.
3. Open each file above from this repo in order, copy the full contents, paste into the editor, and click **Run**.
4. DDL-only files (constraints, functions) often show “Success. No rows returned” — that is normal.

**Option B — Supabase CLI (linked project)**

From the MalliHub repo root, with the CLI logged in and the project linked:

```bash
supabase db push
```

That applies any pending files under `supabase/migrations/`. If you use remote-only workflows, ensure `supabase link` points at the same project as production.

**After migrations**

- Run `SELECT public.backfill_stats_teams_from_rosters();` once if you need roster-derived team labels on existing stats rows (optional if data already backfilled).
- Confirm RPCs exist: `SELECT public.get_warehouse_status();` and test parameters for `get_weekly_top_performers` per the migration file.

## Data Refresh

MalliHub no longer depends on a local Python subprocess at request time.

- FantasyXII remains the ingestion pipeline that syncs Drive-backed source data into Supabase
- The MalliHub refresh button now invalidates app caches and reloads the latest Supabase-backed state
- The navbar shows the latest warehouse freshness summary returned by Supabase

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

1. Push this repo to GitHub and [import it in Vercel](https://vercel.com/new). Set **Root Directory** to `MalliHub` if the repo is the parent FantasyXII monorepo; leave it at the default (repo root) when MalliHub is its own git repository.
2. **Environment variables** (Production + Preview): `PASSWORD` (strong, ≥16 chars), `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
3. Deploy `main`. Optional: connect a custom domain under **Settings → Domains**.

Daily **Drive → Supabase** sync runs from the **FantasyXII** pipeline repo: workflow `.github/workflows/supabase_sync_daily.yml` (re-extracts the last 3 slate days in `America/Santo_Domingo`, uploads stats to Google Drive, then runs `python -m fantasyxii supabase-sync --all`). Required GitHub Actions secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RCLONE_CONFIG_BASE64`, and ESPN secrets (`ESPN_LEAGUE_ID`, `ESPN_S2`, `ESPN_SWID`, optional `LEAGUE_YEAR`).

See also [Next.js deployment docs](https://nextjs.org/docs/app/building-your-application/deploying).
