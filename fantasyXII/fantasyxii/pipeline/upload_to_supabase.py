"""
Upload daily CSVs and web snapshot JSON to Supabase.

Environment (pipeline machine / CI only — never ship service role to the browser):
  SUPABASE_URL
  SUPABASE_SERVICE_ROLE_KEY

Daily files (default layout):
  {data_root}/processed/daily_stats/YYYY-MM/batting_YYYY-MM-DD.csv
  {data_root}/processed/daily_stats/YYYY-MM/pitching_YYYY-MM-DD.csv
  {data_root}/processed/daily_stats/YYYY-MM/rosters_YYYY-MM-DD.csv

Integration from export_web.py after building the web payload dict:
  from fantasyxii.pipeline.upload_to_supabase import upsert_web_snapshot
  upsert_web_snapshot(week, payload_dict)
"""

from __future__ import annotations

import argparse
import csv
import os
from datetime import date
from pathlib import Path
from typing import Any, Iterable

from supabase import Client, create_client


def _require_env(name: str) -> str:
    v = os.environ.get(name, "").strip()
    if not v:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return v


def get_supabase_client() -> Client:
    return create_client(_require_env("SUPABASE_URL"), _require_env("SUPABASE_SERVICE_ROLE_KEY"))


def _parse_int(val: str | None, default: int = 0) -> int:
    if val is None or val == "":
        return default
    try:
        return int(float(val))
    except ValueError:
        return default


def _parse_float(val: str | None) -> float | None:
    if val is None or val == "":
        return None
    try:
        return float(val)
    except ValueError:
        return None


def _batting_row_from_csv(r: dict[str, str], row_date: str) -> dict[str, Any]:
    return {
        "date": row_date,
        "mlb_id": r.get("mlb_id") or None,
        "espn_id": r.get("espn_id") or "",
        "player_name": r.get("player_name") or "",
        "fantasy_team_id": r.get("fantasy_team_id") or None,
        "fantasy_team_name": r.get("fantasy_team_name") or None,
        "fantasy_team_abbrev": r.get("fantasy_team_abbrev") or None,
        "team": r.get("team") or None,
        "ab": _parse_int(r.get("AB")),
        "bb": _parse_int(r.get("BB")),
        "k": _parse_int(r.get("K")),
        "double_2b": _parse_int(r.get("2B")),
        "triple_3b": _parse_int(r.get("3B")),
        "single_1b": _parse_int(r.get("1B")),
        "h": _parse_int(r.get("H")),
        "r": _parse_int(r.get("R")),
        "hr": _parse_int(r.get("HR")),
        "tb": _parse_int(r.get("TB")),
        "rbi": _parse_int(r.get("RBI")),
        "sb": _parse_int(r.get("SB")),
        "obp": _parse_float(r.get("OBP")),
        "slg": _parse_float(r.get("SLG")),
        "ops": _parse_float(r.get("OPS")),
    }


def _pitching_row_from_csv(r: dict[str, str], row_date: str) -> dict[str, Any]:
    return {
        "date": row_date,
        "mlb_id": r.get("mlb_id") or None,
        "espn_id": r.get("espn_id") or "",
        "player_name": r.get("player_name") or "",
        "fantasy_team_id": r.get("fantasy_team_id") or None,
        "fantasy_team_name": r.get("fantasy_team_name") or None,
        "fantasy_team_abbrev": r.get("fantasy_team_abbrev") or None,
        "team": r.get("team") or None,
        "k": _parse_int(r.get("K")),
        "qs": _parse_int(r.get("QS")),
        "w": _parse_int(r.get("W")),
        "era": _parse_float(r.get("ERA")),
        "whip": _parse_float(r.get("WHIP")),
        "k9": _parse_float(r.get("K/9")),
        "svhd": _parse_int(r.get("SVHD")),
        "ip": _parse_float(r.get("IP")) or 0.0,
        "bb": _parse_int(r.get("BB")),
        "er": _parse_int(r.get("ER")),
        "h": _parse_int(r.get("H")),
        "hr": _parse_int(r.get("HR")),
        "pitches": _parse_int(r.get("Pitches")) if r.get("Pitches") not in (None, "") else None,
        "strikes": _parse_int(r.get("Strikes")) if r.get("Strikes") not in (None, "") else None,
    }


def _roster_row_from_csv(r: dict[str, str], row_date: str) -> dict[str, Any]:
    return {
        "date": row_date,
        "team_id": r.get("team_id") or "",
        "team_name": r.get("team_name") or None,
        "team_abbrev": r.get("team_abbrev") or None,
        "player_name": r.get("player_name") or "",
        "espn_id": r.get("espn_id") or "",
        "pro_team": r.get("pro_team") or None,
        "lineup_slot": r.get("lineup_slot") or None,
        "injured": r.get("injured") or None,
        "acquisition_type": r.get("acquisition_type") or None,
    }


def _read_csv_rows(path: Path) -> Iterable[dict[str, str]]:
    with path.open(newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            yield {k: (v if v is not None else "") for k, v in row.items()}


def _chunked(seq: list[dict[str, Any]], size: int) -> Iterable[list[dict[str, Any]]]:
    for i in range(0, len(seq), size):
        yield seq[i : i + size]


def upsert_batting_rows(client: Client, rows: list[dict[str, Any]], chunk_size: int = 500) -> None:
    for batch in _chunked(rows, chunk_size):
        client.table("batting_stats").upsert(batch, on_conflict="date,espn_id").execute()


def upsert_pitching_rows(client: Client, rows: list[dict[str, Any]], chunk_size: int = 500) -> None:
    for batch in _chunked(rows, chunk_size):
        client.table("pitching_stats").upsert(batch, on_conflict="date,espn_id").execute()


def upsert_roster_rows(client: Client, rows: list[dict[str, Any]], chunk_size: int = 500) -> None:
    for batch in _chunked(rows, chunk_size):
        client.table("rosters").upsert(batch, on_conflict="date,espn_id,team_id").execute()


def upsert_daily_csvs(
    iso_date: str,
    *,
    data_root: Path | None = None,
    client: Client | None = None,
) -> None:
    """Upsert the three daily CSVs for YYYY-MM-DD."""
    d = date.fromisoformat(iso_date)
    ym = d.strftime("%Y-%m")
    root = data_root or Path("data")
    base = root / "processed" / "daily_stats" / ym
    suf = iso_date

    bat_path = base / f"batting_{suf}.csv"
    pit_path = base / f"pitching_{suf}.csv"
    ros_path = base / f"rosters_{suf}.csv"

    sb = client or get_supabase_client()

    if bat_path.is_file():
        batting = [_batting_row_from_csv(r, iso_date) for r in _read_csv_rows(bat_path)]
        upsert_batting_rows(sb, batting)
    if pit_path.is_file():
        pitching = [_pitching_row_from_csv(r, iso_date) for r in _read_csv_rows(pit_path)]
        upsert_pitching_rows(sb, pitching)
    if ros_path.is_file():
        rosters = [_roster_row_from_csv(r, iso_date) for r in _read_csv_rows(ros_path)]
        upsert_roster_rows(sb, rosters)


def upsert_web_snapshot(week: int, payload: dict[str, Any], client: Client | None = None) -> None:
    """Upsert JSON payload for a matchup week (call from export_web.py)."""
    sb = client or get_supabase_client()
    sb.table("web_snapshots").upsert(
        {"week": week, "payload": payload},
        on_conflict="week",
    ).execute()


def main() -> None:
    parser = argparse.ArgumentParser(description="Upload FantasyXII daily CSVs to Supabase")
    parser.add_argument("date", help="YYYY-MM-DD")
    parser.add_argument(
        "--data-root",
        type=Path,
        default=None,
        help="Root that contains processed/daily_stats (default: ./data)",
    )
    args = parser.parse_args()
    upsert_daily_csvs(args.date, data_root=args.data_root)


if __name__ == "__main__":
    main()
