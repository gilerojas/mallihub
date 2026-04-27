-- Align the checked-in warehouse migrations with the live MalliHub runtime contract.
-- Safe on existing projects because every change is IF NOT EXISTS.

ALTER TABLE public.batting_stats
  ADD COLUMN IF NOT EXISTS team_id integer,
  ADD COLUMN IF NOT EXISTS team_name text,
  ADD COLUMN IF NOT EXISTS team_abbrev text,
  ADD COLUMN IF NOT EXISTS mlb_team text;

ALTER TABLE public.pitching_stats
  ADD COLUMN IF NOT EXISTS team_id integer,
  ADD COLUMN IF NOT EXISTS team_name text,
  ADD COLUMN IF NOT EXISTS team_abbrev text,
  ADD COLUMN IF NOT EXISTS mlb_team text;

ALTER TABLE public.web_snapshots
  ADD COLUMN IF NOT EXISTS captured_at timestamptz NOT NULL DEFAULT now();
