import { exec } from 'child_process'
import { existsSync } from 'fs'
import { readFile, readdir } from 'fs/promises'
import path from 'path'
import { promisify } from 'util'

const execAsync = promisify(exec)

/**
 * If set (e.g. ../fantasyXII/data/processed/daily_stats), read CSVs from disk instead of rclone.
 * Run once: rclone sync mallitalytics:FantasyXII/data/processed/daily_stats/ <that path>/
 */
function dailyStatsLocalRoot(): string | null {
  const d = process.env.DAILY_STATS_LOCAL_DIR?.trim()
  if (!d) return null
  const abs = path.isAbsolute(d) ? d : path.resolve(process.cwd(), d)
  return existsSync(abs) ? abs : null
}

export type Matchup = {
  week: number;
  home_team: string;
  away_team: string;
  score: string;
  result: string;
  categories: Record<string, { home: number | string; away: number | string }>;
}

export type TeamStanding = {
  rank: number;
  team: string;
  wins: number;
  losses: number;
  ties: number;
  streak: string;
}

export type TeamInfo = {
  name: string;
  owner: string;
  record: string;
}

export type TopPlayer = {
  name: string;
  team: string;
  value: number;
}

export type WebDataPayload = {
  meta: {
    week: number;
    last_updated: string;
    league_name: string;
  };
  standings: TeamStanding[];
  matchups: Matchup[];
  teams: Record<string, TeamInfo>;
  topPerformers?: {
    batters: { hr: TopPlayer[], rbi: TopPlayer[], sb: TopPlayer[] },
    pitchers: { era: TopPlayer[], whip: TopPlayer[], k: TopPlayer[] }
  }
}

// Simple CSV parser
function parseCSV(csvText: string) {
  const lines = csvText.trim().split('\n');
  if (lines.length < 2) return [];
  const headers = lines[0].split(',');
  const data = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',');
    const obj: any = {};
    headers.forEach((header, idx) => {
      obj[header.trim()] = values[idx]?.trim() || '';
    });
    data.push(obj);
  }
  return data;
}

import { MATCHUP_DATES, MATCHUP_ISO_BOUNDS } from '@/lib/matchupDates'

const globalAny: any = global;

const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export function flushCache() {
  globalAny._webDataCache = null;
  globalAny._topPerformersCache = null;
}

// Generate all YYYY-MM-DD date strings between start and end (inclusive)
function getDateRange(startISO: string, endISO: string): string[] {
  const dates: string[] = [];
  const today = new Date().toISOString().split('T')[0];
  const cap = endISO > today ? today : endISO; // Never look ahead of today
  
  let cursor = new Date(startISO + 'T12:00:00Z');
  const endDate = new Date(cap + 'T12:00:00Z');
  
  while (cursor <= endDate) {
    dates.push(cursor.toISOString().split('T')[0]);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

async function loadCsvRowsFromLocal(month: string, filename: string): Promise<any[] | null> {
  const root = dailyStatsLocalRoot()
  if (!root) return null
  const fp = path.join(root, month, filename)
  try {
    const csvText = await readFile(fp, 'utf8')
    return parseCSV(csvText)
  } catch {
    return null
  }
}

// Download and concatenate all daily CSVs for a date range across month folders
async function fetchDailyCSVsForRange(
  type: 'batting' | 'pitching',
  dates: string[]
): Promise<any[]> {
  const BASE = 'mallitalytics:FantasyXII/data/processed/daily_stats'
  const allRows: any[] = []
  const useLocal = dailyStatsLocalRoot() !== null

  // Group dates by YYYY-MM month folder
  const byMonth: Record<string, string[]> = {}
  for (const d of dates) {
    const month = d.substring(0, 7) // e.g. "2026-03"
    if (!byMonth[month]) byMonth[month] = []
    byMonth[month].push(d)
  }

  for (const [month, monthDates] of Object.entries(byMonth)) {
    let existingFiles: string[] = []
    if (useLocal) {
      const root = dailyStatsLocalRoot()!
      const monthDir = path.join(root, month)
      if (!existsSync(monthDir)) continue
      existingFiles = await readdir(monthDir)
    } else {
      try {
        const { stdout } = await execAsync(`rclone lsf "${BASE}/${month}/"`)
        existingFiles = stdout.trim().split('\n').filter(Boolean)
      } catch {
        continue
      }
    }

    const fetchOne = async (date: string) => {
      const filename = `${type}_${date}.csv`
      if (!existingFiles.includes(filename)) return
      try {
        if (useLocal) {
          const rows = await loadCsvRowsFromLocal(month, filename)
          if (rows) allRows.push(...rows)
          return
        }
        const { stdout: csvText } = await execAsync(`rclone cat "${BASE}/${month}/${filename}"`)
        allRows.push(...parseCSV(csvText))
      } catch (e) {
        console.warn(`Could not fetch ${filename}: ${e}`)
      }
    }

    await Promise.all(monthDates.map(fetchOne))
  }

  return allRows
}

// Aggregate daily rows by player, summing counting stats
function aggregateBatters(rows: any[]): any[] {
  const byPlayer: Record<string, any> = {};
  
  for (const r of rows) {
    const key = r.player_name || r.PlayerName || 'Unknown';
    if (!byPlayer[key]) {
      byPlayer[key] = {
        name: key,
        team: r.fantasy_team_abbrev || r.team || 'FA',
        AB: 0, H: 0, HR: 0, R: 0, TB: 0, RBI: 0, SB: 0,
        BB: 0, OBP_num: 0, // for OPS calculation
      };
    }
    const p = byPlayer[key];
    p.AB  += parseFloat(r.AB  || '0') || 0;
    p.H   += parseFloat(r.H   || '0') || 0;
    p.HR  += parseFloat(r.HR  || '0') || 0;
    p.R   += parseFloat(r.R   || '0') || 0;
    p.TB  += parseFloat(r.TB  || '0') || 0;
    p.RBI += parseFloat(r.RBI || '0') || 0;
    p.SB  += parseFloat(r.SB  || '0') || 0;
    p.BB  += parseFloat(r.BB  || '0') || 0;
  }
  
  return Object.values(byPlayer).map(p => ({
    ...p,
    OPS: p.AB + p.BB > 0 
      ? parseFloat(((p.H + p.BB) / (p.AB + p.BB) + p.TB / Math.max(p.AB, 1)).toFixed(3))
      : 0,
  }));
}

// Aggregate daily pitching rows, recalculating ERA/WHIP/K9 from raw counting stats
function aggregatePitchers(rows: any[]): any[] {
  const byPlayer: Record<string, any> = {};
  
  for (const r of rows) {
    const key = r.player_name || r.PlayerName || 'Unknown';
    if (!byPlayer[key]) {
      byPlayer[key] = {
        name: key,
        team: r.fantasy_team_abbrev || r.team || 'FA',
        K: 0, QS: 0, W: 0, SVHD: 0,
        IP: 0, ER: 0, H_allowed: 0, BB: 0,
      };
    }
    const p = byPlayer[key];
    p.K    += parseFloat(r.K    || '0') || 0;
    p.QS   += parseFloat(r.QS   || '0') || 0;
    p.W    += parseFloat(r.W    || '0') || 0;
    p.SVHD += parseFloat(r.SVHD || '0') || 0;
    p.IP   += parseFloat(r.IP   || '0') || 0;
    p.ER   += parseFloat(r.ER   || '0') || 0;
    p.H_allowed += parseFloat(r.H || '0') || 0;
    p.BB   += parseFloat(r.BB   || '0') || 0;
  }
  
  return Object.values(byPlayer).map(p => ({
    ...p,
    ERA:  p.IP > 0 ? parseFloat(((p.ER * 9) / p.IP).toFixed(3)) : null,
    WHIP: p.IP > 0 ? parseFloat(((p.H_allowed + p.BB) / p.IP).toFixed(3)) : null,
    K9:   p.IP > 0 ? parseFloat(((p.K * 9) / p.IP).toFixed(3)) : 0,
  }));
}

export async function getTopPerformers(week: number = 1) {
  if (process.env.NODE_ENV !== 'development') {
    return null; 
  }

  globalAny._topPerformersCache = globalAny._topPerformersCache || {};

  const cacheKey = `week_${week}`;
  const cachedData = globalAny._topPerformersCache[cacheKey];

  if (cachedData && (Date.now() - cachedData.time < CACHE_TTL)) {
    console.log(`Serving top performers (week ${week}) from global cache...`);
    return cachedData.data;
  }

  try {
    const bounds = MATCHUP_ISO_BOUNDS[week];
    if (!bounds) {
      console.error(`No date bounds found for week ${week}`);
      return null;
    }
    
    console.log(`Fetching stats for Matchup ${week}: ${bounds.start} → ${bounds.end}`);
    const dates = getDateRange(bounds.start, bounds.end);
    console.log(`  → Date range includes ${dates.length} days: ${dates[0]} to ${dates[dates.length - 1]}`);
    
    if (dates.length === 0) {
      console.log(`  → No dates available yet (matchup hasn't started)`);
      return null;
    }
    
    const [rawBatters, rawPitchers] = await Promise.all([
      fetchDailyCSVsForRange('batting', dates),
      fetchDailyCSVsForRange('pitching', dates),
    ]);
    
    console.log(`  → Loaded ${rawBatters.length} batting rows, ${rawPitchers.length} pitching rows`);

    const battersAgg = aggregateBatters(rawBatters);
    const pitchersAgg = aggregatePitchers(rawPitchers);
    
    const MIN_IP = 5; // Lower threshold for early-week views

    const getTop = (data: any[], key: string, asc: boolean = false, limit: number = 5) => {
      return data
        .filter(d => d[key] !== null && d[key] !== undefined)
        .sort((a, b) => asc ? a[key] - b[key] : b[key] - a[key])
        .slice(0, limit)
        .map(d => ({ name: d.name, team: d.team, value: d[key] }));
    };

    const res = {
      batters: {
        h:   getTop(battersAgg, 'H'),
        r:   getTop(battersAgg, 'R'),
        hr:  getTop(battersAgg, 'HR'),
        tb:  getTop(battersAgg, 'TB'),
        rbi: getTop(battersAgg, 'RBI'),
        sb:  getTop(battersAgg, 'SB'),
        ops: getTop(battersAgg.filter(b => b.AB > 0), 'OPS'),
      },
      pitchers: {
        k:    getTop(pitchersAgg, 'K'),
        qs:   getTop(pitchersAgg, 'QS'),
        w:    getTop(pitchersAgg, 'W'),
        svhd: getTop(pitchersAgg, 'SVHD'),
        era:  getTop(pitchersAgg.filter(p => p.IP >= MIN_IP), 'ERA', true),
        whip: getTop(pitchersAgg.filter(p => p.IP >= MIN_IP), 'WHIP', true),
        k9:   getTop(pitchersAgg.filter(p => p.IP >= MIN_IP), 'K9'),
      }
    };

    globalAny._topPerformersCache[cacheKey] = { data: res, time: Date.now() };
    return res;

  } catch (e) {
    console.error("Failed to parse CSVs via rclone:", e);
    return null;
  }
}

export async function getWebData(): Promise<WebDataPayload> {
  const url = process.env.WEB_DATA_URL

  // During local development: optional local JSON (instant) before rclone.
  if (process.env.NODE_ENV === 'development' && !url) {
    if (globalAny._webDataCache && (Date.now() - globalAny._lastCacheTime < CACHE_TTL)) {
      console.log('Serving web data from global cache...')
      return globalAny._webDataCache;
    }

    const localWeb = process.env.WEB_DATA_LOCAL_PATH?.trim()
    if (localWeb) {
      const abs = path.isAbsolute(localWeb) ? localWeb : path.resolve(process.cwd(), localWeb)
      if (existsSync(abs)) {
        try {
          const raw = await readFile(abs, 'utf8')
          const parsed = JSON.parse(raw)
          globalAny._webDataCache = parsed
          globalAny._lastCacheTime = Date.now()
          console.log('Loaded web data from WEB_DATA_LOCAL_PATH:', abs)
          return parsed
        } catch (e) {
          console.warn('WEB_DATA_LOCAL_PATH read failed, falling back to rclone:', e)
        }
      }
    }

    try {
      console.log('Fetching live cloud data via local rclone instance...')
      const { stdout } = await execAsync('rclone cat mallitalytics:FantasyXII/web_data.json')
      const parsed = JSON.parse(stdout)
      globalAny._webDataCache = parsed
      globalAny._lastCacheTime = Date.now()
      return parsed
    } catch (e) {
      console.error('Failed to read from rclone. Ensure mallitalytics is configured.', e)
      // Fallback
    }
  }

  // Production Vercel Fetch (requires WEB_DATA_URL to be set)
  if (url) {
    const res = await fetch(url, { next: { revalidate: 3600 } })
    if (!res.ok) {
      throw new Error('Failed to fetch web data from google drive via URL')
    }
    return res.json()
  }

  // Final Mock Recovery
  return {
    meta: { week: 1, last_updated: new Date().toISOString(), league_name: 'FantasyXII' },
    standings: [
      { rank: 1, team: 'GNk', wins: 1, losses: 0, ties: 0, streak: 'W1' },
      { rank: 2, team: 'LM17', wins: 0, losses: 1, ties: 0, streak: 'L1' }
    ],
    matchups: [],
    teams: {
      'GNk': { name: 'Team North', owner: 'GNk', record: '1-0-0' },
      'LM17': { name: 'Team South', owner: 'LM17', record: '0-1-0' }
    }
  }
}
