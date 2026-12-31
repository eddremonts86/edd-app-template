import { describe, expect, it } from 'vite-plus/test'
import { formatRelative } from '@/modules/dashboard/model/format'
import { accountTrend, tally } from '@/modules/dashboard/model/stats'

describe('tally', () => {
  it('keeps undeclared values, so the parts add up to the total', () => {
    const { parts, total } = tally(
      [
        { key: 'admin', total: '2' },
        { key: 'auditor', total: 3 },
        { key: null, total: 1 },
      ],
      ['admin', 'user'],
    )

    expect(parts).toEqual({ admin: 2, user: 0, other: 4 })
    expect(total).toBe(6)
  })
})

describe('accountTrend', () => {
  it('takes the week counts from the bars', () => {
    const trend = accountTrend([
      { day: -1, total: 1 },
      { day: 0, total: '2' },
      { day: 6, total: 1 },
      { day: 7, total: 5 },
      { day: 13, total: 1 },
      { day: 14, total: 9 },
    ])

    expect(trend.newByDay).toEqual([3, 0, 0, 0, 0, 0, 1, 5, 0, 0, 0, 0, 0, 1])
    expect(trend).toMatchObject({ newThisWeek: 4, newLastWeek: 6 })
  })
})

describe('formatRelative', () => {
  const now = Date.parse('2026-12-29T12:00:00Z')

  it('never rounds an age up', () => {
    expect(formatRelative('2026-12-27T00:30:00Z', 'en', now)).toBe('2 days ago')
    expect(formatRelative('2026-12-27T20:00:00Z', 'en', now)).toBe('1 day ago')
    expect(formatRelative('2026-12-29T11:59:50Z', 'en', now)).toBe('10 seconds ago')
    expect(formatRelative('2026-12-29T12:00:05Z', 'en', now)).toBe('now')
  })

  it('writes Danish in Danish', () => {
    expect(formatRelative('2026-12-26T00:00:00Z', 'dk', now)).toBe('for 3 dage siden')
  })
})
