// Precise ISO date bounds for each matchup period (from ESPN schedule)
export const MATCHUP_DATES: Record<number, string> = {
  1: "Mar 25 - Apr 5",
  2: "Apr 6 - 12",
  3: "Apr 13 - 19",
  4: "Apr 20 - 26",
  5: "Apr 27 - May 3",
  6: "May 4 - 10",
  7: "May 11 - 17",
  8: "May 18 - 24",
  9: "May 25 - 31",
  10: "Jun 1 - 7",
  11: "Jun 8 - 14",
  12: "Jun 15 - 21",
  13: "Jun 22 - 28",
  14: "Jun 29 - Jul 5",
  15: "Jul 6 - 19",
  16: "Jul 20 - 26",
  17: "Jul 27 - Aug 2",
  18: "Aug 3 - 9",
  19: "Aug 10 - 16",
  20: "Aug 17 - 23",
  21: "Aug 24 - 30",
};

// Precise ISO start/end dates for each matchup week
export const MATCHUP_ISO_BOUNDS: Record<number, { start: string; end: string }> = {
  1:  { start: "2026-03-25", end: "2026-04-05" },
  2:  { start: "2026-04-06", end: "2026-04-12" },
  3:  { start: "2026-04-13", end: "2026-04-19" },
  4:  { start: "2026-04-20", end: "2026-04-26" },
  5:  { start: "2026-04-27", end: "2026-05-03" },
  6:  { start: "2026-05-04", end: "2026-05-10" },
  7:  { start: "2026-05-11", end: "2026-05-17" },
  8:  { start: "2026-05-18", end: "2026-05-24" },
  9:  { start: "2026-05-25", end: "2026-05-31" },
  10: { start: "2026-06-01", end: "2026-06-07" },
  11: { start: "2026-06-08", end: "2026-06-14" },
  12: { start: "2026-06-15", end: "2026-06-21" },
  13: { start: "2026-06-22", end: "2026-06-28" },
  14: { start: "2026-06-29", end: "2026-07-05" },
  15: { start: "2026-07-06", end: "2026-07-19" },
  16: { start: "2026-07-20", end: "2026-07-26" },
  17: { start: "2026-07-27", end: "2026-08-02" },
  18: { start: "2026-08-03", end: "2026-08-09" },
  19: { start: "2026-08-10", end: "2026-08-16" },
  20: { start: "2026-08-17", end: "2026-08-23" },
  21: { start: "2026-08-24", end: "2026-08-30" },
};

const DEFAULT_MATCHUP_TZ = 'America/New_York'

/** YYYY-MM-DD for `date` in `timeZone` (for comparing to MATCHUP_ISO_BOUNDS). */
export function calendarDateInTimeZone(date: Date, timeZone: string = DEFAULT_MATCHUP_TZ): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const g = (t: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === t)?.value ?? ''
  return `${g('year')}-${g('month')}-${g('day')}`
}

/** True when today's calendar date (in league timezone) falls within that matchup week's window. */
export function isMatchupWeekOngoing(
  week: number,
  now: Date = new Date(),
  timeZone: string = DEFAULT_MATCHUP_TZ,
): boolean {
  const b = MATCHUP_ISO_BOUNDS[week]
  if (!b) return false
  const today = calendarDateInTimeZone(now, timeZone)
  return today >= b.start && today <= b.end
}

export type MatchupWeekPhase = 'past' | 'ongoing' | 'future'

export function getMatchupWeekPhase(
  week: number,
  now: Date = new Date(),
  timeZone: string = DEFAULT_MATCHUP_TZ,
): MatchupWeekPhase {
  const b = MATCHUP_ISO_BOUNDS[week]
  if (!b) return 'future'

  const today = calendarDateInTimeZone(now, timeZone)
  if (today < b.start) return 'future'
  if (today > b.end) return 'past'
  return 'ongoing'
}

export function getCurrentMatchupWeek(
  fallbackWeek: number,
  now: Date = new Date(),
  timeZone: string = DEFAULT_MATCHUP_TZ,
): number {
  const today = calendarDateInTimeZone(now, timeZone)
  const current = Object.entries(MATCHUP_ISO_BOUNDS).find(([, bounds]) =>
    today >= bounds.start && today <= bounds.end
  )
  return current ? Number(current[0]) : fallbackWeek
}
