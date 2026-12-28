import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requirePermission } from '@/shared/lib/auth/authorize'
import { requireAuthUser } from '@/shared/lib/auth/server'
import { PRESET_IDS } from '../model/presets'
import { type ActiveTheme, THEME_MODES, themeVersionSchema } from '../model/theme'
import * as store from './theme-store.server'

/**
 * Public on purpose: every visitor needs the look of the app. It returns values
 * of active themes only, never names, drafts or themes not switched on.
 */
export const getActiveThemeFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ActiveTheme> => {
    try {
      return await store.readActiveTheme()
    } catch (error) {
      // No database, no custom look: the app still renders with its defaults.
      console.warn('Could not read the active theme:', error)
      return {}
    }
  },
)

/** Everything below changes how the app looks for everyone. */
async function editor(context: unknown): Promise<string> {
  await requirePermission(context, 'site_settings.update')
  const user = await requireAuthUser()
  return user.email ?? user.userId
}

const id = z.string().regex(/^[a-z0-9-]{1,64}$/)
const name = z.string().trim().min(1).max(60)
const seen = z.object({ id, updatedAt: z.iso.datetime() })
const mode = z.enum(THEME_MODES)

export const listThemesFn = createServerFn({ method: 'GET' }).handler(async ({ context }) => {
  await editor(context)
  return store.listThemes()
})

export const createThemeFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      name,
      modes: z.array(mode).min(1),
      from: id.optional(),
      preset: z.enum(PRESET_IDS).optional(),
    }),
  )
  .handler(async ({ data, context }) => store.createTheme(data, await editor(context)))

export const saveThemeDraftFn = createServerFn({ method: 'POST' })
  .validator(seen.extend({ name, draft: themeVersionSchema }))
  .handler(async ({ data, context }) => store.saveDraft(data, await editor(context)))

export const applyThemeFn = createServerFn({ method: 'POST' })
  .validator(seen)
  .handler(async ({ data, context }) => store.applyDraft(data, await editor(context)))

export const restoreThemeFn = createServerFn({ method: 'POST' })
  .validator(seen.extend({ index: z.number().int().min(0).max(9) }))
  .handler(async ({ data, context }) => store.restoreVersion(data, await editor(context)))

export const deleteThemeFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id }))
  .handler(async ({ data, context }) => {
    await editor(context)
    await store.deleteTheme(data.id)
  })

export const activateThemeFn = createServerFn({ method: 'POST' })
  .validator(z.object({ mode, id: id.nullable() }))
  .handler(async ({ data, context }) => store.activateTheme(data, await editor(context)))
