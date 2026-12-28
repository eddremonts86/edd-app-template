/**
 * Themes live in `site_settings`: one `theme:<id>` row per theme, and one
 * `theme_active:<mode>` row per mode naming the theme switched on for it, so
 * switching one mode never touches the other. No table of their own.
 */
import { and, eq, inArray, like } from 'drizzle-orm'
import { z } from 'zod'
import { loadDb } from '@/shared/lib/db/load'
import { siteSettings } from '@/shared/lib/db/schema'
import { isReadable } from '../model/contrast'
import { type PresetId, PRESETS } from '../model/presets'
import {
  type ActiveTheme,
  resolveMode,
  THEME_MODES,
  type ThemeMode,
  type ThemeVersion,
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

const recordSchema = appliedRowSchema.extend({
  name: z.string(),
  draft: themeVersionSchema,
  history: z.array(z.object({ version: themeVersionSchema, at: z.string(), by: z.string() })),
})
export type ThemeRecord = z.infer<typeof recordSchema>
/** `updatedAt` is what a writer hands back to prove they saw the latest version. */
export type StoredTheme = ThemeRecord & { id: string; updatedAt: string }

const HISTORY_LIMIT = 10

/** The messages are codes the page translates. */
export type ThemeErrorCode = 'stale' | 'contrast' | 'active' | 'missing' | 'mode'
const refuse = (code: ThemeErrorCode): never => {
  throw new Error(code)
}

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

function toTheme(row: { key: string; value: unknown; updatedAt: Date }): StoredTheme | null {
  const parsed = recordSchema.safeParse(row.value)
  if (!parsed.success) return null
  return {
    ...parsed.data,
    id: row.key.slice(themeKey('').length),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function listThemes() {
  const db = await loadDb()
  const rows = await db
    .select()
    .from(siteSettings)
    .where(like(siteSettings.key, themeKey('%')))
  const themes = rows.flatMap((row) => toTheme(row) ?? [])
  themes.sort((a, b) => a.name.localeCompare(b.name))
  return { themes, active: await readActiveSlots() }
}

async function findTheme(id: string): Promise<StoredTheme> {
  const db = await loadDb()
  const [row] = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, themeKey(id)))
  return (row && toTheme(row)) || refuse('missing')
}

/** A starter keeps its own id, so it is added once however often it is asked for. */
export async function createTheme(
  {
    name,
    modes,
    from,
    preset,
  }: { name: string; modes: ThemeMode[]; from?: string; preset?: PresetId },
  by: string,
) {
  const source: ThemeVersion = preset
    ? PRESETS[preset]
    : from
      ? (await findTheme(from)).applied
      : {}
  const version: ThemeVersion = { radius: source.radius, fonts: source.fonts }
  for (const mode of modes) version[mode] = source[mode] ?? {}

  const id = preset ?? crypto.randomUUID()
  const db = await loadDb()
  await db
    .insert(siteSettings)
    .values({
      key: themeKey(id),
      value: { name, draft: version, applied: version, history: [] },
      updatedAt: new Date(),
      updatedBy: by,
    })
    .onConflictDoNothing()
  return { id }
}

/** Writes only if nobody else has written since `updatedAt`, in one statement. */
async function save(
  { id, updatedAt }: { id: string; updatedAt: string },
  { id: _id, updatedAt: _seen, ...record }: StoredTheme,
  by: string,
) {
  const db = await loadDb()
  const written = await db
    .update(siteSettings)
    .set({ value: record, updatedAt: new Date(), updatedBy: by })
    .where(and(eq(siteSettings.key, themeKey(id)), eq(siteSettings.updatedAt, new Date(updatedAt))))
    .returning({ updatedAt: siteSettings.updatedAt })
  if (written.length === 0) refuse('stale')
  return { updatedAt: written[0]!.updatedAt.toISOString() }
}

interface Seen {
  id: string
  updatedAt: string
}

export async function saveDraft(input: Seen & { name: string; draft: ThemeVersion }, by: string) {
  const theme = await findTheme(input.id)
  // The modes a theme covers are chosen when it is created.
  if (THEME_MODES.some((mode) => !theme.applied[mode] !== !input.draft[mode])) refuse('mode')
  return save(input, { ...theme, name: input.name, draft: input.draft }, by)
}

export async function applyDraft(input: Seen, by: string) {
  const theme = await findTheme(input.id)
  if (!isReadable(theme.draft)) refuse('contrast')
  const previous = { version: theme.applied, at: new Date().toISOString(), by }
  const history = [previous, ...theme.history].slice(0, HISTORY_LIMIT)
  return save(input, { ...theme, applied: theme.draft, history }, by)
}

/** Brings an earlier version back as the draft; applying it is a separate step. */
export async function restoreVersion(input: Seen & { index: number }, by: string) {
  const theme = await findTheme(input.id)
  const entry = theme.history[input.index] ?? refuse('missing')
  return save(input, { ...theme, draft: entry.version }, by)
}

export async function deleteTheme(id: string) {
  if (Object.values(await readActiveSlots()).includes(id)) refuse('active')
  const db = await loadDb()
  await db.delete(siteSettings).where(eq(siteSettings.key, themeKey(id)))
}

/** `id: null` goes back to Default. */
export async function activateTheme(
  { mode, id }: { mode: ThemeMode; id: string | null },
  by: string,
) {
  const db = await loadDb()
  if (id === null) {
    await db.delete(siteSettings).where(eq(siteSettings.key, activeKey(mode)))
    return
  }

  const values = (await findTheme(id)).applied[mode] ?? refuse('mode')
  if (!isReadable({ [mode]: values })) refuse('contrast')
  const row = { value: id, updatedAt: new Date(), updatedBy: by }
  await db
    .insert(siteSettings)
    .values({ key: activeKey(mode), ...row })
    .onConflictDoUpdate({ target: siteSettings.key, set: row })
}
