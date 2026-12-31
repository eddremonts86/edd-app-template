import type { UsageRow } from '@/modules/ai/audit'

export type { UsageRow }

export const USAGE_UNITS = ['day', 'week', 'month', 'year'] as const
export type UsageUnit = (typeof USAGE_UNITS)[number]

/** How many periods a chart reaches back, up to the present one. Years: all there are. */
const REACH = { day: 30, week: 12, month: 12 }
/** The theme has five chart colours; the providers after them share one bar. */
const MAX_SERIES = 5

const DAY_MS = 86_400_000

export const tokensOf = (row: UsageRow) => row.promptTokens + row.completionTokens

/** Providers in the order they were first used, so that a new one never repaints the others. */
export function usageSeries(rows: UsageRow[]) {
  const all = [...new Set(rows.map((row) => row.providerId))]
  const named = all.length > MAX_SERIES ? all.slice(0, MAX_SERIES - 1) : all
  return { named, rest: all.length > named.length }
}

/** The first day of the period `at` falls in. Weeks start on Monday. */
export function periodStart(at: Date, unit: UsageUnit): Date {
  const [year, month, day] = [at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()]
  if (unit === 'year') return new Date(Date.UTC(year, 0))
  if (unit === 'month') return new Date(Date.UTC(year, month))
  const back = unit === 'week' ? (at.getUTCDay() + 6) % 7 : 0
  return new Date(Date.UTC(year, month, day - back))
}

function previous(start: Date, unit: UsageUnit): Date {
  return periodStart(new Date(start.getTime() - DAY_MS), unit)
}

export interface UsagePeriod {
  start: Date
  /** One figure per series, in the order of `usageSeries`; the last one may be the rest. */
  questions: number[]
  tokens: number[]
}

/** The latest periods, oldest first, with the empty ones in between. */
export function usagePeriods(rows: UsageRow[], unit: UsageUnit, now = new Date()): UsagePeriod[] {
  const { named, rest } = usageSeries(rows)
  const size = named.length + (rest ? 1 : 0)
  const zeros = () => Array.from({ length: size }, () => 0)

  const firstYear = Math.min(
    now.getUTCFullYear(),
    ...rows.map((row) => Number(row.day.slice(0, 4))),
  )
  const count = unit === 'year' ? now.getUTCFullYear() - firstYear + 1 : REACH[unit]
  const periods: UsagePeriod[] = []
  let start = periodStart(now, unit)
  for (let index = 0; index < count; index++) {
    periods.unshift({ start, questions: zeros(), tokens: zeros() })
    start = previous(start, unit)
  }

  const byStart = new Map(periods.map((period) => [period.start.getTime(), period]))
  for (const row of rows) {
    const period = byStart.get(periodStart(new Date(row.day), unit).getTime())
    if (!period) continue
    const at = named.indexOf(row.providerId)
    const series = at === -1 ? named.length : at
    period.questions[series]! += row.questions
    period.tokens[series]! += tokensOf(row)
  }
  return periods
}

export function usageTotals(rows: UsageRow[]) {
  const sum = (some: UsageRow[], of: (row: UsageRow) => number) =>
    some.reduce((total, row) => total + of(row), 0)
  const { named, rest } = usageSeries(rows)
  const others = rows.filter((row) => !named.includes(row.providerId))
  return {
    sent: sum(rows, (row) => row.promptTokens),
    received: sum(rows, (row) => row.completionTokens),
    /** The first day with tokens; the questions from before did not record them. */
    since: rows
      .filter((row) => tokensOf(row) > 0)
      .map((row) => row.day)
      .sort()[0],
    byProvider: [
      ...named.map((providerId) =>
        sum(
          rows.filter((row) => row.providerId === providerId),
          tokensOf,
        ),
      ),
      ...(rest ? [sum(others, tokensOf)] : []),
    ],
  }
}
