-- Copy fantasy team labels from daily rosters onto stats rows (same date + espn_id).
-- Use when CSV stats omit team_* but rosters are complete (common with warehouse extracts).

CREATE OR REPLACE FUNCTION public.backfill_stats_teams_from_rosters()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  nbat bigint;
  npit bigint;
BEGIN
  UPDATE public.batting_stats b
  SET
    team_id = r.team_id,
    team_name = r.team_name,
    team_abbrev = r.team_abbrev
  FROM (
    SELECT DISTINCT ON (date, espn_id)
      date,
      espn_id,
      team_id,
      team_name,
      team_abbrev
    FROM public.rosters
    WHERE espn_id IS NOT NULL
    ORDER BY date, espn_id, team_id
  ) r
  WHERE b.date = r.date
    AND b.espn_id = r.espn_id;

  GET DIAGNOSTICS nbat = ROW_COUNT;

  UPDATE public.pitching_stats p
  SET
    team_id = r.team_id,
    team_name = r.team_name,
    team_abbrev = r.team_abbrev
  FROM (
    SELECT DISTINCT ON (date, espn_id)
      date,
      espn_id,
      team_id,
      team_name,
      team_abbrev
    FROM public.rosters
    WHERE espn_id IS NOT NULL
    ORDER BY date, espn_id, team_id
  ) r
  WHERE p.date = r.date
    AND p.espn_id = r.espn_id;

  GET DIAGNOSTICS npit = ROW_COUNT;

  RETURN jsonb_build_object(
    'batting_rows_updated', nbat,
    'pitching_rows_updated', npit
  );
END;
$$;

REVOKE ALL ON FUNCTION public.backfill_stats_teams_from_rosters() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.backfill_stats_teams_from_rosters() TO service_role;
