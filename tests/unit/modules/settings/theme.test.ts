// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vite-plus/test'
import { activeKey, readActiveTheme } from '@/modules/settings/api/theme-store.server'
import {
  buildThemeCss,
  COLOR_TOKENS,
  FONTS,
  themeVersionSchema,
  type ThemeVersion,
} from '@/modules/settings/model/theme'
import { siteSettings } from '@/shared/lib/db/schema'

const rows = vi.hoisted(() => new Map<string, unknown>())

vi.mock('drizzle-orm', async (original) => ({
  ...(await original<typeof import('drizzle-orm')>()),
  inArray: (_column: unknown, keys: string[]) => keys,
}))
vi.mock('@/shared/lib/db/load', () => ({
  loadDb: async () => ({
    select: () => ({
      from: (table: unknown) => ({
        where: async (keys: string[]) => {
          expect(table).toBe(siteSettings)
          return keys.flatMap((key) => (rows.has(key) ? [{ key, value: rows.get(key) }] : []))
        },
      }),
    }),
  }),
}))

const summer: ThemeVersion = { light: { colors: { primary: { l: 0.6, c: 0.2, h: 80 } } } }
const winter: ThemeVersion = { light: {}, dark: {}, radius: 0.5 }

describe('theme model', () => {
  const css = readFileSync('src/shared/styles/globals.css', 'utf8')

  it.each(['light', 'dark'])('knows every colour that the %s block declares', (mode) => {
    const block = css.split(`\n[data-theme-scope='${mode}'] {`)[1]!.split('\n}')[0]!
    const declared = [...block.matchAll(/^\s+--([a-z0-9-]+):\s*(?:oklch\(|#)/gm)]
      .map((match) => match[1])
      .filter((name) => !name!.startsWith('shadow'))
    expect(declared.sort()).toEqual([...COLOR_TOKENS].sort())
  })

  it('writes each mode under its own selector, from numbers only', () => {
    expect(
      buildThemeCss({
        light: { colors: { primary: { l: 0.6, c: 0.2, h: 80 } }, radius: 0.5 },
        dark: {
          shadows: {
            default: {
              x: 0,
              y: 4,
              blur: 16,
              spread: 0,
              color: { l: 0, c: 0, h: 0, alpha: 0.2 },
            },
          },
          fonts: { sans: 'system' },
        },
      }),
    ).toMatch(
      /^:root:not\(\.dark\),:root \[data-theme-scope='light'\]\{--primary:oklch\(0\.6 0\.2 80\);--radius:0\.5rem\}:root\.dark,:root \[data-theme-scope='dark'\]\{--shadow:0px 4px 16px 0px oklch\(0 0 0 \/ 0\.2\);--font-sans:ui-sans-serif.+\}$/,
    )
  })

  it('imports every font a theme can pick', () => {
    const families = Object.values(FONTS)
      .flatMap((fonts) => Object.values(fonts))
      .flatMap((stack) => /^'(.+) Variable'/.exec(stack)?.[1] ?? [])
    for (const family of new Set(families)) {
      const name = family.toLowerCase().replaceAll(' ', '-')
      expect(css).toContain(`@import '@fontsource-variable/${name}';`)
    }
  })

  it('writes nothing for a theme that changes nothing', () => {
    expect(buildThemeCss({ light: {}, dark: undefined })).toBe('')
  })

  it.each([
    ['a colour as text', { light: { colors: { primary: 'red;}</style><script>' } } }],
    ['text inside a colour', { light: { colors: { primary: { l: '0', c: 0, h: 0 } } } }],
    ['an unlisted font', { fonts: { sans: "x', serif;}body{display:none" } }],
    ['a huge radius', { radius: 40 }],
  ])('refuses %s', (_name, value) => {
    expect(themeVersionSchema.safeParse(value).success).toBe(false)
  })

  it('drops a token it no longer knows instead of refusing the theme', () => {
    const parsed = themeVersionSchema.parse({
      light: { colors: { retired: { l: 0, c: 0, h: 0 } } },
    })
    expect(parsed).toEqual({ light: { colors: {} } })
  })
})

describe('the active theme', () => {
  it('is empty when nothing is switched on', async () => {
    rows.clear()
    rows.set('theme:a', { applied: summer })
    await expect(readActiveTheme()).resolves.toEqual({})
  })

  it('takes each mode from the theme switched on for it, applied values only', async () => {
    rows.clear()
    rows.set(activeKey('light'), 'a')
    rows.set(activeKey('dark'), 'b')
    rows.set('theme:a', { name: 'Summer', applied: summer, draft: winter })
    rows.set('theme:b', { name: 'Winter', applied: winter, draft: summer })
    await expect(readActiveTheme()).resolves.toEqual({
      light: summer.light,
      dark: { radius: 0.5 },
    })
  })

  it('ignores a slot whose theme is gone or unreadable', async () => {
    rows.clear()
    rows.set(activeKey('light'), 'gone')
    rows.set(activeKey('dark'), 'bad')
    rows.set('theme:bad', { applied: { radius: 'wide' } })
    await expect(readActiveTheme()).resolves.toEqual({})
  })
})
