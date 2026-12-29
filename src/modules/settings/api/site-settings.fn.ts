import { createServerFn } from '@tanstack/react-start'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requirePermission } from '@/shared/lib/auth/authorize'
import { requireAuthUser } from '@/shared/lib/auth/server'
import { loadDb } from '@/shared/lib/db/load'
import { siteSettings } from '@/shared/lib/db/schema'
import { parseStoredLinks, socialLinkSchema } from '../model/social-links'

export const SOCIAL_LINKS_KEY = 'social_links'

// ---------------------------------------------------------------------------
// Server functions
// ---------------------------------------------------------------------------

export const getSocialLinksFn = createServerFn({ method: 'GET' }).handler(async () => {
  const db = await loadDb()
  const row = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, SOCIAL_LINKS_KEY))
    .limit(1)

  return parseStoredLinks(row[0]?.value)
})

export const updateSocialLinksFn = createServerFn({ method: 'POST' })
  .validator(z.array(socialLinkSchema).max(50))
  .handler(async ({ data, context }) => {
    await requirePermission(context, 'site_settings.update')
    const user = await requireAuthUser()
    const db = await loadDb()

    await db
      .insert(siteSettings)
      .values({
        key: SOCIAL_LINKS_KEY,
        value: data,
        updatedAt: new Date(),
        updatedBy: user.email ?? user.userId,
      })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: {
          value: data,
          updatedAt: new Date(),
          updatedBy: user.email ?? user.userId,
        },
      })

    return { success: true }
  })
