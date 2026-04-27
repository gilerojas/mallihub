-- MalliHub / FantasyXII warehouse schema (reference migration).
-- Run in Supabase SQL editor or via CLI if tables are missing or need alignment.
-- Adjust if your live project already differs; keep UNIQUE constraints for upserts.

-- Batting: one row per player per calendar day
CREATE TABLE IF NOT EXISTS public.batting_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  mlb_id text,
  espn_id text NOT NULL,
  player_name text NOT NULL,
  fantasy_team_id text,
  fantasy_team_name text,
  fantasy_team_abbrev text,
  team text,
  ab integer NOT NULL DEFAULT 0,
  bb integer NOT NULL DEFAULT 0,
  k integer NOT NULL DEFAULT 0,
  double_2b integer NOT NULL DEFAULT 0,
  triple_3b integer NOT NULL DEFAULT 0,
  single_1b integer NOT NULL DEFAULT 0,
  h integer NOT NULL DEFAULT 0,
  r integer NOT NULL DEFAULT 0,
  hr integer NOT NULL DEFAULT 0,
  tb integer NOT NULL DEFAULT 0,
  rbi integer NOT NULL DEFAULT 0,
  sb integer NOT NULL DEFAULT 0,
  obp double precision,
  slg double precision,
  ops double precision,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT batting_stats_date_espn_unique UNIQUE (date, espn_id)
);

CREATE INDEX IF NOT EXISTS batting_stats_date_idx ON public.batting_stats (date);

-- Pitching: one row per player per calendar day
CREATE TABLE IF NOT EXISTS public.pitching_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  mlb_id text,
  espn_id text NOT NULL,
  player_name text NOT NULL,
  fantasy_team_id text,
  fantasy_team_name text,
  fantasy_team_abbrev text,
  team text,
  k integer NOT NULL DEFAULT 0,
  qs integer NOT NULL DEFAULT 0,
  w integer NOT NULL DEFAULT 0,
  era double precision,
  whip double precision,
  k9 double precision,
  svhd integer NOT NULL DEFAULT 0,
  ip double precision NOT NULL DEFAULT 0,
  bb integer NOT NULL DEFAULT 0,
  er integer NOT NULL DEFAULT 0,
  h integer NOT NULL DEFAULT 0,
  hr integer NOT NULL DEFAULT 0,
  pitches integer,
  strikes integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pitching_stats_date_espn_unique UNIQUE (date, espn_id)
);

CREATE INDEX IF NOT EXISTS pitching_stats_date_idx ON public.pitching_stats (date);

-- Rosters: daily snapshot
CREATE TABLE IF NOT EXISTS public.rosters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  team_id text NOT NULL,
  team_name text,
  team_abbrev text,
  player_name text NOT NULL,
  espn_id text NOT NULL,
  pro_team text,
  lineup_slot text,
  injured text,
  acquisition_type text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rosters_date_espn_team_unique UNIQUE (date, espn_id, team_id)
);

CREATE INDEX IF NOT EXISTS rosters_date_idx ON public.rosters (date);

-- Web JSON (standings, matchups, teams, meta) — one logical row per matchup week
CREATE TABLE IF NOT EXISTS public.web_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week integer NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT web_snapshots_week_unique UNIQUE (week)
);

CREATE INDEX IF NOT EXISTS web_snapshots_week_idx ON public.web_snapshots (week);

-- Read access for the Next.js server (anon key). Tighten to service_role only if preferred.
ALTER TABLE public.batting_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pitching_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rosters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.web_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read batting_stats" ON public.batting_stats;
CREATE POLICY "Allow public read batting_stats"
  ON public.batting_stats FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Allow public read pitching_stats" ON public.pitching_stats;
CREATE POLICY "Allow public read pitching_stats"
  ON public.pitching_stats FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Allow public read rosters" ON public.rosters;
CREATE POLICY "Allow public read rosters"
  ON public.rosters FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Allow public read web_snapshots" ON public.web_snapshots;
CREATE POLICY "Allow public read web_snapshots"
  ON public.web_snapshots FOR SELECT TO anon, authenticated USING (true);

-- Service role bypasses RLS for the Python pipeline (uses SUPABASE_SERVICE_ROLE_KEY).
