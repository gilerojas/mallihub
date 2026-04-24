-- Runtime read models for MalliHub's Supabase-backed app layer.
-- These functions keep the Next.js server thin and avoid broad per-request row fetches.

CREATE INDEX IF NOT EXISTS batting_stats_date_espn_lookup_idx
  ON public.batting_stats (date, espn_id);

CREATE INDEX IF NOT EXISTS pitching_stats_date_espn_lookup_idx
  ON public.pitching_stats (date, espn_id);

CREATE INDEX IF NOT EXISTS rosters_date_espn_lookup_idx
  ON public.rosters (date, espn_id);

CREATE OR REPLACE FUNCTION public.get_warehouse_status()
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'web_week', (
      SELECT ws.week
      FROM public.web_snapshots ws
      ORDER BY ws.week DESC NULLS LAST
      LIMIT 1
    ),
    'snapshot_captured_at', (
      SELECT ws.captured_at
      FROM public.web_snapshots ws
      ORDER BY ws.week DESC NULLS LAST
      LIMIT 1
    ),
    'payload_last_updated', (
      SELECT ws.payload->'meta'->>'last_updated'
      FROM public.web_snapshots ws
      ORDER BY ws.week DESC NULLS LAST
      LIMIT 1
    ),
    'latest_batting_date', (SELECT max(date)::text FROM public.batting_stats),
    'latest_pitching_date', (SELECT max(date)::text FROM public.pitching_stats),
    'latest_roster_date', (SELECT max(date)::text FROM public.rosters)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_weekly_top_performers(
  start_date date,
  end_date date,
  result_limit integer DEFAULT 10,
  min_ip numeric DEFAULT 5
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH batting_base AS (
    SELECT
      b.espn_id::text AS espn_id,
      max(b.player_name) AS player_name,
      max(COALESCE(NULLIF(b.team_abbrev, ''), NULLIF(b.team_name, ''), 'FA')) AS team,
      SUM(COALESCE(b.ab, 0))::numeric AS ab,
      SUM(COALESCE(b.bb, 0))::numeric AS bb,
      SUM(COALESCE(b.h, 0))::numeric AS h,
      SUM(COALESCE(b.r, 0))::numeric AS r,
      SUM(COALESCE(b.hr, 0))::numeric AS hr,
      SUM(COALESCE(b.tb, 0))::numeric AS tb,
      SUM(COALESCE(b.rbi, 0))::numeric AS rbi,
      SUM(COALESCE(b.sb, 0))::numeric AS sb
    FROM public.batting_stats b
    WHERE b.date BETWEEN start_date AND end_date
    GROUP BY b.espn_id::text
  ),
  pitching_base AS (
    SELECT
      p.espn_id::text AS espn_id,
      max(p.player_name) AS player_name,
      max(COALESCE(NULLIF(p.team_abbrev, ''), NULLIF(p.team_name, ''), 'FA')) AS team,
      SUM(COALESCE(p.ip, 0))::numeric AS ip,
      SUM(COALESCE(p.k, 0))::numeric AS k,
      SUM(COALESCE(p.qs, 0))::numeric AS qs,
      SUM(COALESCE(p.w, 0))::numeric AS w,
      SUM(COALESCE(p.svhd, 0))::numeric AS svhd,
      SUM(COALESCE(p.er, 0))::numeric AS er,
      SUM(COALESCE(p.bb, 0))::numeric AS bb,
      SUM(COALESCE(p.h, 0))::numeric AS h
    FROM public.pitching_stats p
    WHERE p.date BETWEEN start_date AND end_date
    GROUP BY p.espn_id::text
  )
  SELECT jsonb_build_object(
    'batters', jsonb_build_object(
      'h', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('name', t.player_name, 'team', t.team, 'value', t.h)), '[]'::jsonb)
        FROM (
          SELECT player_name, team, h
          FROM batting_base
          ORDER BY h DESC, player_name ASC
          LIMIT result_limit
        ) t
      ),
      'r', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('name', t.player_name, 'team', t.team, 'value', t.r)), '[]'::jsonb)
        FROM (
          SELECT player_name, team, r
          FROM batting_base
          ORDER BY r DESC, player_name ASC
          LIMIT result_limit
        ) t
      ),
      'hr', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('name', t.player_name, 'team', t.team, 'value', t.hr)), '[]'::jsonb)
        FROM (
          SELECT player_name, team, hr
          FROM batting_base
          ORDER BY hr DESC, player_name ASC
          LIMIT result_limit
        ) t
      ),
      'tb', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('name', t.player_name, 'team', t.team, 'value', t.tb)), '[]'::jsonb)
        FROM (
          SELECT player_name, team, tb
          FROM batting_base
          ORDER BY tb DESC, player_name ASC
          LIMIT result_limit
        ) t
      ),
      'rbi', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('name', t.player_name, 'team', t.team, 'value', t.rbi)), '[]'::jsonb)
        FROM (
          SELECT player_name, team, rbi
          FROM batting_base
          ORDER BY rbi DESC, player_name ASC
          LIMIT result_limit
        ) t
      ),
      'sb', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('name', t.player_name, 'team', t.team, 'value', t.sb)), '[]'::jsonb)
        FROM (
          SELECT player_name, team, sb
          FROM batting_base
          ORDER BY sb DESC, player_name ASC
          LIMIT result_limit
        ) t
      ),
      'ops', (
        SELECT COALESCE(
          jsonb_agg(
            jsonb_build_object(
              'name', t.player_name,
              'team', t.team,
              'value', t.ops
            )
          ),
          '[]'::jsonb
        )
        FROM (
          SELECT
            player_name,
            team,
            round(((h + bb) / (ab + bb)) + (tb / ab), 3) AS ops
          FROM batting_base
          WHERE ab > 0 AND (ab + bb) > 0
          ORDER BY ops DESC, player_name ASC
          LIMIT result_limit
        ) t
      )
    ),
    'pitchers', jsonb_build_object(
      'k', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('name', t.player_name, 'team', t.team, 'value', t.k)), '[]'::jsonb)
        FROM (
          SELECT player_name, team, k
          FROM pitching_base
          ORDER BY k DESC, player_name ASC
          LIMIT result_limit
        ) t
      ),
      'qs', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('name', t.player_name, 'team', t.team, 'value', t.qs)), '[]'::jsonb)
        FROM (
          SELECT player_name, team, qs
          FROM pitching_base
          ORDER BY qs DESC, player_name ASC
          LIMIT result_limit
        ) t
      ),
      'w', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('name', t.player_name, 'team', t.team, 'value', t.w)), '[]'::jsonb)
        FROM (
          SELECT player_name, team, w
          FROM pitching_base
          ORDER BY w DESC, player_name ASC
          LIMIT result_limit
        ) t
      ),
      'svhd', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('name', t.player_name, 'team', t.team, 'value', t.svhd)), '[]'::jsonb)
        FROM (
          SELECT player_name, team, svhd
          FROM pitching_base
          ORDER BY svhd DESC, player_name ASC
          LIMIT result_limit
        ) t
      ),
      'era', (
        SELECT COALESCE(
          jsonb_agg(jsonb_build_object('name', t.player_name, 'team', t.team, 'value', t.era)),
          '[]'::jsonb
        )
        FROM (
          SELECT player_name, team, round((er * 9) / ip, 3) AS era
          FROM pitching_base
          WHERE ip >= min_ip AND ip > 0
          ORDER BY era ASC, player_name ASC
          LIMIT result_limit
        ) t
      ),
      'whip', (
        SELECT COALESCE(
          jsonb_agg(jsonb_build_object('name', t.player_name, 'team', t.team, 'value', t.whip)),
          '[]'::jsonb
        )
        FROM (
          SELECT player_name, team, round((bb + h) / ip, 3) AS whip
          FROM pitching_base
          WHERE ip >= min_ip AND ip > 0
          ORDER BY whip ASC, player_name ASC
          LIMIT result_limit
        ) t
      ),
      'k9', (
        SELECT COALESCE(
          jsonb_agg(jsonb_build_object('name', t.player_name, 'team', t.team, 'value', t.k9)),
          '[]'::jsonb
        )
        FROM (
          SELECT player_name, team, round((k * 9) / ip, 3) AS k9
          FROM pitching_base
          WHERE ip >= min_ip AND ip > 0
          ORDER BY k9 DESC, player_name ASC
          LIMIT result_limit
        ) t
      )
    )
  );
$$;

REVOKE ALL ON FUNCTION public.get_warehouse_status() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_weekly_top_performers(date, date, integer, numeric) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_warehouse_status() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_weekly_top_performers(date, date, integer, numeric)
  TO anon, authenticated, service_role;
