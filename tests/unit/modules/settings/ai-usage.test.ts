import { describe, expect, it } from 'vite-plus/test'
import {
  type UsageRow,
  usagePeriods,
  usageSeries,
  usageTotals,
} from '@/modules/settings/model/ai-usage'

const now = new Date('2026-12-29T12:00:00Z')
const row = (day: string, providerId: string, questions: number, tokens = 0): UsageRow => ({
  day,
  providerId,
  questions,
  promptTokens: tokens,
  completionTokens: 0,
})
describe('usagePeriods', () => {
  // 2026-12-28 is a Monday, so the 27th belongs to the week before.
  const rows = [
    row('2025-03-01', 'openai', 7, 70),
    row('2026-12-27', 'ollama', 1, 10),
    row('2026-12-28', 'ollama', 2, 20),
    row('2026-12-29', 'openai', 4, 40),
  ]

  it.each([
    ['day', 30, [4, 0]],
    ['week', 12, [4, 2]],
    ['month', 12, [4, 3]],
    ['year', 2, [4, 3]],
  ] as const)('by %s', (unit, count, latest) => {
    const periods = usagePeriods(rows, unit, now)
    expect(periods).toHaveLength(count)
    expect(periods.at(-1)!.questions).toEqual(latest)
    expect(periods.at(-1)!.tokens).toEqual(latest.map((n) => n * 10))
  })

  it('keeps an earlier year on its own', () => {
    expect(usagePeriods(rows, 'year', now)[0]!.questions).toEqual([7, 0])
  })
})

it('gives the providers after the fifth colour one bar, and loses none of their tokens', () => {
  const rows = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => row('2026-12-29', id, 1, 10))
  expect(usageSeries(rows)).toEqual({ named: ['a', 'b', 'c', 'd'], rest: true })
  expect(usageTotals(rows)).toMatchObject({ sent: 60, byProvider: [10, 10, 10, 10, 20] })
  expect(usagePeriods(rows, 'day', now).at(-1)!.tokens).toEqual([10, 10, 10, 10, 20])
})
