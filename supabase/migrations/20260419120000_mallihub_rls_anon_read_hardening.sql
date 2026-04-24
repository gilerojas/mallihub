-- MalliHub production hardening: RLS + read-only SELECT for anon/authenticated.
-- Safe to re-run; aligns with 20260413000000_mallihub_warehouse.sql tail.
-- MalliHub on Vercel should use SUPABASE_ANON_KEY only; Python supabase-sync uses service_role (bypasses RLS).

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
