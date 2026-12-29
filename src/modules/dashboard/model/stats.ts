export const DAY_MS = 24 * 60 * 60 * 1000
/** Days in the new-accounts trend: the last week and the one before it. */
export const TREND_DAYS = 14

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

/**
 * Counts per known key. A value nobody declared goes to `other` instead of being dropped, so the
 * parts always add up to the total.
 */
export function tally(
  rows: Array<{ key: string | null; total: number | string }>,
  known: readonly string[],
) {
  const parts: Record<string, number> = Object.fromEntries(known.map((key) => [key, 0]))
  for (const row of rows) {
    const key = row.key !== null && known.includes(row.key) ? row.key : 'other'
    parts[key] = (parts[key] ?? 0) + Number(row.total)
  }
  return { parts, total: sum(Object.values(parts)) }
}

/** `newByDay[0]` is the last 24 hours. The week counts come from it, so the chart and they agree. */
export function accountTrend(rows: Array<{ day: number; total: number | string }>) {
  const newByDay: number[] = Array.from({ length: TREND_DAYS }, () => 0)
  for (const { day, total } of rows) {
    // A clock a little ahead writes a row from "tomorrow": it is new, count it as today's.
    const index = Math.max(0, day)
    if (index < TREND_DAYS) newByDay[index] += Number(total)
  }
  return {
    newByDay,
    newThisWeek: sum(newByDay.slice(0, 7)),
    newLastWeek: sum(newByDay.slice(7)),
  }
}
