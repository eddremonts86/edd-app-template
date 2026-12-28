/**
 * Themes live in `site_settings`: one `theme:<id>` row per theme, and one
 * `theme_active:<mode>` row per mode naming the theme switched on for it, so
 * switching one mode never touches the other. No table of their own.
 */
import { inArray } from 'drizzle-orm'
import { z } from 'zod'
import { loadDb } from '@/shared/lib/db/load'
import { siteSettings } from '@/shared/lib/db/schema'
import {
  type ActiveTheme,
  resolveMode,
  THEME_MODES,
  type ThemeMode,
  themeVersionSchema,
} from '../model/theme'

export const activeKey = (mode: ThemeMode) => `theme_active:${mode}`
export const themeKey = (id: string) => `theme:${id}`

export type ActiveSlots = Record<ThemeMode, string | null>

export async function readActiveSlots(): Promise<ActiveSlots> {
  const db = await loadDb()
  const rows = await db
    .select({ key: siteSettings.key, value: siteSettings.value })
    .from(siteSettings)
    .where(inArray(siteSettings.key, THEME_MODES.map(activeKey)))

  const slot = (mode: ThemeMode) => {
    const value = rows.find((row) => row.key === activeKey(mode))?.value
    return typeof value === 'string' ? value : null
  }
  return { light: slot('light'), dark: slot('dark') }
}

const appliedRowSchema = z.object({ applied: themeVersionSchema })

/** The applied values of the active themes, and nothing about any other theme. */
export async function readActiveTheme(): Promise<ActiveTheme> {
  const slots = await readActiveSlots()
  const ids = THEME_MODES.flatMap((mode) => slots[mode] ?? [])
  if (ids.length === 0) return {}

  const db = await loadDb()
  const rows = await db
    .select({ key: siteSettings.key, value: siteSettings.value })
    .from(siteSettings)
    .where(inArray(siteSettings.key, ids.map(themeKey)))

  const theme: ActiveTheme = {}
  for (const mode of THEME_MODES) {
    const id = slots[mode]
    const row = id ? rows.find((candidate) => candidate.key === themeKey(id)) : undefined
    const parsed = appliedRowSchema.safeParse(row?.value)
    if (parsed.success) theme[mode] = resolveMode(parsed.data.applied, mode)
  }
  return theme
}
