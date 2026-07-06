export type Matchup = {
  week: number
  home_team: string
  away_team: string
  score: string
  result: string
  categories: Record<
    string,
    {
      home: number | string
      away: number | string
      /** WIN/LOSS/TIE from ESPN snapshot values (layer 1); cells may show warehouse totals. */
      outcome?: 'home' | 'away' | 'tie'
    }
  >
}

export const MATCHUP_CATEGORY_ORDER = [
  'H',
  'R',
  'HR',
  'TB',
  'RBI',
  'SB',
  'OPS',
  'K',
  'QS',
  'W',
  'ERA',
  'WHIP',
  'K/9',
  'SVHD',
] as const

export type MatchupCategoryKey = (typeof MATCHUP_CATEGORY_ORDER)[number]

export type WeeklyTeamAggregate = {
  team: string
  batting: {
    h: number
    r: number
    hr: number
    tb: number
    rbi: number
    sb: number
    ops: number
  }
  pitching: {
    k: number
    qs: number
    w: number
    era: number
    whip: number
    k9: number
    svhd: number
  }
}

export type TeamStanding = {
  rank: number
  team: string
  wins: number
  losses: number
  ties: number
  streak: string
}

export type TeamInfo = {
  name: string
  owner: string
  record: string
  abbrev?: string
}

export type TopPlayer = {
  name: string
  /** Fantasy team abbrev (or name) from roster. */
  team: string
  /** MLB club from daily stats (e.g. LAD, NYY). */
  mlbTeam?: string
  value: number
}

export type TopPerformersWeek = {
  batters: {
    h: TopPlayer[]
    r: TopPlayer[]
    hr: TopPlayer[]
    tb: TopPlayer[]
    rbi: TopPlayer[]
    sb: TopPlayer[]
    ops: TopPlayer[]
    /** Carousel PerformanceScore (matchup_mvp.py); same metric as malliscore in lib/malliscore.ts. */
    malliscore: TopPlayer[]
  }
  pitchers: {
    k: TopPlayer[]
    qs: TopPlayer[]
    w: TopPlayer[]
    svhd: TopPlayer[]
    era: TopPlayer[]
    whip: TopPlayer[]
    k9: TopPlayer[]
    /** Carousel PerformanceScore (matchup_mvp.py); same metric as lib/malliscore.ts pitchers. */
    malliscore: TopPlayer[]
  }
}

export type WebDataPayload = {
  meta: {
    week: number
    last_updated: string
    league_name: string
  }
  standings: TeamStanding[]
  matchups: Matchup[]
  teams: Record<string, TeamInfo>
  topPerformers?: Record<string, TopPerformersWeek>
}

export type WarehouseFreshness = {
  webWeek: number | null
  snapshotCapturedAt: string | null
  payloadLastUpdated: string | null
  latestBattingDate: string | null
  latestPitchingDate: string | null
  latestRosterDate: string | null
}

/** Navbar: schedule vs data-age lines (no server-only import on the client). */
export type WarehouseFreshnessDisplay = {
  scheduleLine: string
  dataLine: string
}

export type BattingStatRow = {
  date: string
  mlb_id?: string | number | null
  espn_id: string | number
  player_name: string
  team_id: string | number | null
  team_abbrev: string | null
  team_name: string | null
  mlb_team?: string | number | null
  ab: number | null
  bb: number | null
  h: number | null
  r: number | null
  hr: number | null
  tb: number | null
  rbi: number | null
  sb: number | null
}

export type PitchingStatRow = {
  date: string
  mlb_id?: string | number | null
  espn_id: string | number
  player_name: string
  team_id: string | number | null
  team_abbrev: string | null
  team_name: string | null
  mlb_team?: string | number | null
  /** Decimal thirds from sync, or baseball string from CSV (e.g. ``6.1``). */
  ip: number | string | null
  k: number | null
  qs: number | null
  w: number | null
  svhd: number | null
  er: number | null
  bb: number | null
  h: number | null
}

export type RosterStatRow = {
  date: string
  espn_id: string | number
  lineup_slot: string | null
}

export const WAREHOUSE_CACHE_TAG = 'warehouse'
export const TOP_N = 10
export const MIN_IP_PITCHING_LEADERS = 5

export const LIVE_WAREHOUSE_SCHEMA = {
  battingStats: {
    table: 'batting_stats',
    identity: ['id', 'date', 'mlb_id', 'espn_id', 'player_name'],
    fantasyTeam: ['team_id', 'team_name', 'team_abbrev'],
    mlbTeam: 'mlb_team',
  },
  pitchingStats: {
    table: 'pitching_stats',
    identity: ['id', 'date', 'mlb_id', 'espn_id', 'player_name'],
    fantasyTeam: ['team_id', 'team_name', 'team_abbrev'],
    mlbTeam: 'mlb_team',
  },
  rosters: {
    table: 'rosters',
    identity: ['id', 'date', 'team_id', 'espn_id', 'player_name'],
    fantasyTeam: ['team_id', 'team_name', 'team_abbrev'],
    mlbTeam: 'pro_team',
  },
  webSnapshots: {
    table: 'web_snapshots',
    identity: ['id', 'week'],
    snapshotColumns: ['captured_at', 'payload'],
  },
} as const
