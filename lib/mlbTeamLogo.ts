/**
 * Resolve ESPN/warehouse MLB team strings to MLB Stats API team IDs for cap logos.
 * Mirrors fantasyxii/helpers/player_mapper.py ESPN_TO_MLB_ABBR + team_abbr_to_id.json.
 */

/** ESPN abbreviations that differ from MLB Stats API keys. */
const ESPN_TO_MLB_ABBR: Record<string, string> = {
  Ari: 'AZ',
  Oak: 'ATH',
  ChW: 'CWS',
  WSH: 'WSH',
  WAS: 'WSH',
  KCR: 'KC',
  SFG: 'SF',
  TBR: 'TB',
  SDP: 'SD',
}

/** MLB Stats API team id by standard abbreviation (from team_abbr_to_id.json). */
const MLB_TEAM_ID_BY_ABBR: Record<string, number> = {
  ATH: 133,
  PIT: 134,
  SD: 135,
  SEA: 136,
  SF: 137,
  STL: 138,
  TB: 139,
  TEX: 140,
  TOR: 141,
  MIN: 142,
  PHI: 143,
  ATL: 144,
  CWS: 145,
  MIA: 146,
  NYY: 147,
  MIL: 158,
  LAA: 108,
  AZ: 109,
  BAL: 110,
  BOS: 111,
  CHC: 112,
  CIN: 113,
  CLE: 114,
  COL: 115,
  DET: 116,
  HOU: 117,
  KC: 118,
  LAD: 119,
  WSH: 120,
  NYM: 121,
}

/** Full / alternate names → standard abbrev (for warehouse strings like "Dodgers"). */
const MLB_NAME_TO_ABBR: Record<string, string> = {
  angels: 'LAA',
  'los angeles angels': 'LAA',
  diamondbacks: 'AZ',
  dbacks: 'AZ',
  athletics: 'ATH',
  as: 'ATH',
  "a's": 'ATH',
  pirates: 'PIT',
  padres: 'SD',
  mariners: 'SEA',
  giants: 'SF',
  'san francisco giants': 'SF',
  cardinals: 'STL',
  rays: 'TB',
  rangers: 'TEX',
  'blue jays': 'TOR',
  twins: 'MIN',
  phillies: 'PHI',
  braves: 'ATL',
  'white sox': 'CWS',
  marlins: 'MIA',
  yankees: 'NYY',
  brewers: 'MIL',
  dodgers: 'LAD',
  'los angeles dodgers': 'LAD',
  nationals: 'WSH',
  mets: 'NYM',
  orioles: 'BAL',
  redsox: 'BOS',
  'red sox': 'BOS',
  cubs: 'CHC',
  reds: 'CIN',
  guardians: 'CLE',
  indians: 'CLE',
  rockies: 'COL',
  tigers: 'DET',
  astros: 'HOU',
  royals: 'KC',
  'kansas city royals': 'KC',
}

function normalizeKey(raw: string): string {
  return raw.trim().toLowerCase()
}

function espnAbbrevToMlbKey(abbrev: string): string | null {
  const trimmed = abbrev.trim()
  if (!trimmed) return null
  const titleCase =
    trimmed.length >= 2
      ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase()
      : trimmed.toUpperCase()
  const mapped = ESPN_TO_MLB_ABBR[trimmed] ?? ESPN_TO_MLB_ABBR[titleCase]
  const key = (mapped ?? trimmed).toUpperCase()
  return MLB_TEAM_ID_BY_ABBR[key] != null ? key : null
}

/** Resolve display string to MLB team id, or null if unknown. */
export function resolveMlbTeamId(mlbTeam: string | undefined): number | null {
  if (!mlbTeam?.trim()) return null
  const raw = mlbTeam.trim()
  const lower = normalizeKey(raw)

  const byName = MLB_NAME_TO_ABBR[lower]
  if (byName) return MLB_TEAM_ID_BY_ABBR[byName] ?? null

  const abbrKey = espnAbbrevToMlbKey(raw)
  if (abbrKey) return MLB_TEAM_ID_BY_ABBR[abbrKey] ?? null

  return null
}

/** Cap logo on MLB static CDN (SVG). */
export function mlbTeamCapLogoUrl(teamId: number): string {
  return `https://www.mlbstatic.com/team-logos/team-cap-on-light/${teamId}.svg`
}

export function getMlbTeamLogoUrl(mlbTeam: string | undefined): string | null {
  const id = resolveMlbTeamId(mlbTeam)
  return id != null ? mlbTeamCapLogoUrl(id) : null
}
