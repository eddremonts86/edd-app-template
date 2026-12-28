/**
 * Themes live in `site_settings`: one `theme:<id>` row per theme and one
 * `theme_active` row naming the theme of each mode. No table of their own.
 */
import { eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { loadDb } from '@/shared/lib/db/load'
import { siteSettings } from '@/shared/lib/db/schema'
import { type ActiveTheme, resolveMode, THEME_MODES, themeVersionSchema } from '../model/theme'

export const ACTIVE_THEME_KEY = 'theme_active'
export const themeKey = (id: string) => `theme:${id}`

export const activeSlotsSchema = z.object({
  light: z.string().nullable().catch(null),
  dark: z.string().nullable().catch(null),
})
export type ActiveSlots = z.infer<typeof activeSlotsSchema>

export function parseActiveSlots(value: unknown): ActiveSlots {
  const parsed = activeSlotsSchema.safeParse(value)
  return parsed.success ? parsed.data : { light: null, dark: null }
}

const appliedRowSchema = z.object({ applied: themeVersionSchema })

/** The applied values of the active themes, and nothing about any other theme. */
export async function readActiveTheme(): Promise<ActiveTheme> {
  const db = await loadDb()
  const [activeRow] = await db
    .select({ value: siteSettings.value })
    .from(siteSettings)
    .where(eq(siteSettings.key, ACTIVE_THEME_KEY))
    .limit(1)

  const slots = parseActiveSlots(activeRow?.value)
  const ids = THEME_MODES.flatMap((mode) => slots[mode] ?? [])
  if (ids.length === 0) return {}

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
