// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import {
  activateTheme,
  applyDraft,
  createTheme,
  deleteTheme,
  listThemes,
  readActiveTheme,
  restoreVersion,
  saveDraft,
} from '@/modules/settings/api/theme-store.server'
import { fixLightness, contrastRatio, hexToOklch, oklchToHex } from '@/modules/settings/model/color'
import { contrastFailures } from '@/modules/settings/model/contrast'
import { DEFAULT_COLORS } from '@/modules/settings/model/defaults'
import type { ThemeVersion } from '@/modules/settings/model/theme'

type Row = { key: string; value: unknown; updatedAt: Date; updatedBy?: string }
type Match = (row: Row) => boolean

const rows = vi.hoisted(() => new Map<string, unknown>())
const table = rows as unknown as Map<string, Row>

// Conditions become predicates over the fake table below.
vi.mock('drizzle-orm', async (original) => {
  const field = (column: { name: string }) => (column.name === 'key' ? 'key' : 'updatedAt')
  const value = (input: unknown) => (input instanceof Date ? input.getTime() : input)
  return {
    ...(await original<typeof import('drizzle-orm')>()),
    eq: (column: { name: string }, wanted: unknown) => (row: Row) =>
      value(row[field(column)]) === value(wanted),
    and:
      (...parts: Match[]) =>
      (row: Row) =>
        parts.every((part) => part(row)),
    inArray: (column: { name: string }, wanted: unknown[]) => (row: Row) =>
      wanted.includes(row[field(column)]),
    like: (column: { name: string }, pattern: string) => (row: Row) =>
      String(row[field(column)]).startsWith(pattern.slice(0, -1)),
  }
})
vi.mock('@/shared/lib/db/load', () => ({
  loadDb: async () => {
    const find = (match: Match) => [...table.values()].filter(match)
    return {
      select: () => ({ from: () => ({ where: async (match: Match) => find(match) }) }),
      insert: () => ({
        values: (row: Row) => {
          const write = () => void table.set(row.key, row)
          return {
            onConflictDoNothing: async () => {
              if (!table.has(row.key)) write()
            },
            then: (done: () => void) => {
              write()
              done()
            },
            onConflictDoUpdate: async () => write(),
          }
        },
      }),
      update: () => ({
        set: (changes: Partial<Row>) => ({
          where: (match: Match) => ({
            returning: async () =>
              find(match).map((row) => {
                table.set(row.key, { ...row, ...changes })
                return { updatedAt: changes.updatedAt! }
              }),
          }),
        }),
      }),
      delete: () => ({
        where: async (match: Match) => find(match).forEach((row) => table.delete(row.key)),
      }),
    }
  },
}))

const only = async () => (await listThemes()).themes[0]!
const create = async (modes: Array<'light' | 'dark'> = ['light', 'dark']) => {
  await createTheme({ name: 'Summer', modes }, 'admin')
  return only()
}
// Text as light as the page it sits on.
const unreadable: ThemeVersion = {
  light: { colors: { foreground: { l: 0.95, c: 0, h: 0 } } },
  dark: {},
}
const green: ThemeVersion = {
  light: { colors: { primary: { l: 0.45, c: 0.15, h: 150 } } },
  dark: {},
}

beforeEach(() => {
  table.clear()
  vi.useRealTimers()
})

describe('contrast', () => {
  it.each(['light', 'dark'] as const)('Default passes every blocking check in %s', (mode) => {
    expect(contrastFailures(mode, {}).filter((failure) => failure.blocks)).toEqual([])
  })

  it('finds the nearest lightness that reads', () => {
    const page = DEFAULT_COLORS.light.background
    const fixed = fixLightness({ l: 0.95, c: 0.05, h: 150 }, page, 4.5)!
    expect(fixed).toMatchObject({ c: 0.05, h: 150 })
    expect(contrastRatio(fixed, page)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio({ ...fixed, l: fixed.l + 0.01 }, page)).toBeLessThan(4.5)
  })

  it('judges a see-through colour by what is seen', () => {
    const black = { l: 0, c: 0, h: 0 }
    const white = { l: 1, c: 0, h: 0 }
    expect(contrastRatio({ ...black, alpha: 0 }, white)).toBeCloseTo(1)
  })

  it('reads back the hex it writes', () => {
    expect(oklchToHex(hexToOklch('#3b82f6')!)).toBe('#3b82f6')
    expect(hexToOklch('blue')).toBeNull()
  })
})

describe('themes', () => {
  it('starts as Default: no values, nothing switched on', async () => {
    const theme = await create(['dark'])
    expect(theme.applied).toEqual({ dark: {} })
    expect((await listThemes()).active).toEqual({ light: null, dark: null })
  })

  it('shows a draft to nobody until it is applied', async () => {
    const theme = await create()
    await activateTheme({ mode: 'light', id: theme.id }, 'admin')
    const saved = await saveDraft({ ...theme, draft: green }, 'admin')
    expect((await readActiveTheme()).light?.colors).toBeUndefined()

    await applyDraft({ id: theme.id, updatedAt: saved.updatedAt }, 'admin')
    expect((await readActiveTheme()).light?.colors).toEqual(green.light!.colors)
  })

  it('will not apply colours that cannot be read', async () => {
    const theme = await create()
    const saved = await saveDraft({ ...theme, draft: unreadable }, 'admin')
    await expect(applyDraft({ id: theme.id, updatedAt: saved.updatedAt }, 'admin')).rejects.toThrow(
      'contrast',
    )
    expect((await only()).applied).toEqual({ light: {}, dark: {} })
  })

  it('will not switch on a mode that cannot be read', async () => {
    const theme = await create()
    table.set(`theme:${theme.id}`, {
      ...table.get(`theme:${theme.id}`)!,
      value: { name: 'x', draft: unreadable, applied: unreadable, history: [] },
    })
    await expect(activateTheme({ mode: 'light', id: theme.id }, 'admin')).rejects.toThrow(
      'contrast',
    )
    await activateTheme({ mode: 'dark', id: theme.id }, 'admin')
  })

  it('refuses a write made over a newer one', async () => {
    vi.useFakeTimers({ now: 1000 })
    const theme = await create()
    vi.setSystemTime(2000)
    await saveDraft({ ...theme, draft: green }, 'first')
    await expect(saveDraft({ ...theme, draft: theme.draft }, 'second')).rejects.toThrow('stale')
  })

  it('brings an earlier version back as the draft only', async () => {
    const theme = await create()
    const saved = await saveDraft({ ...theme, draft: green }, 'admin')
    const applied = await applyDraft({ id: theme.id, updatedAt: saved.updatedAt }, 'admin')
    await restoreVersion({ id: theme.id, updatedAt: applied.updatedAt, index: 0 }, 'admin')
    const restored = await only()
    expect(restored.draft).toEqual(theme.applied)
    expect(restored.applied).toEqual(green)
  })

  it('keeps the modes a theme was created with', async () => {
    const theme = await create(['dark'])
    await expect(saveDraft({ ...theme, draft: green }, 'admin')).rejects.toThrow('mode')
    await expect(activateTheme({ mode: 'light', id: theme.id }, 'admin')).rejects.toThrow('mode')
  })

  it('switches one mode without touching the other, and will not delete a theme in use', async () => {
    const theme = await create()
    await activateTheme({ mode: 'dark', id: theme.id }, 'admin')
    expect((await listThemes()).active).toEqual({ light: null, dark: theme.id })
    await expect(deleteTheme(theme.id)).rejects.toThrow('active')

    await activateTheme({ mode: 'dark', id: null }, 'admin')
    await deleteTheme(theme.id)
    expect((await listThemes()).themes).toEqual([])
  })
})

it('gives e-mails the live light colours as hex', async () => {
  const { readEmailColors } = await import('@/modules/settings/api/email-colors.server')
  const colors = await readEmailColors()
  expect(Object.values(colors)).toHaveLength(7)
  for (const value of Object.values(colors)) expect(value).toMatch(/^#[0-9a-f]{6}$/)
})
