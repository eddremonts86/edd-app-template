import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

/** All a browser may change here. Anything else in the body is refused. */
const settingsSchema = z.strictObject({ forceLocale: z.enum(['en', 'es', 'dk']).optional() })

/** What to answer instead of serving the request; null when the caller holds the permission. */
async function denied(permission: string): Promise<Response | null> {
  const { requirePermission } = await import('@/shared/lib/auth/authorize')
  try {
    await requirePermission({}, permission)
    return null
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message !== 'Unauthorized' && message !== 'Forbidden') throw error
    const { createJsonErrorResponse } = await import('@/modules/ai/server')
    return createJsonErrorResponse(message, message === 'Unauthorized' ? 401 : 403)
  }
}

export const Route = createFileRoute('/api/ai/audit')({
  component: () => null,
  server: {
    handlers: {
      GET: async () => {
        const refusal = await denied('ai_log.read')
        if (refusal) return refusal
        const { createJsonResponse, readAuditData, readUsage } = await import('@/modules/ai/server')
        const { logs, settings } = await readAuditData()
        const { isAllowed } = await import('@/shared/lib/auth/authorize')
        if (await isAllowed('ai_log.read_all')) {
          return createJsonResponse({ logs, settings, usage: await readUsage() })
        }

        const { requireAuthUser } = await import('@/shared/lib/auth/server')
        const me = await requireAuthUser()
        const mine = (entry: unknown) =>
          (entry as { user?: string }).user === (me.email ?? me.userId)
        return createJsonResponse({
          logs: logs.filter(mine),
          settings,
          usage: await readUsage(me.userId),
        })
      },
      POST: async ({ request }: { request: Request }) => {
        const refusal = await denied('ai_settings.update')
        if (refusal) return refusal
        const { createJsonErrorResponse, createJsonResponse, writeAuditSettings } =
          await import('@/modules/ai/server')
        const body = settingsSchema.safeParse(await request.json().catch(() => null))
        if (!body.success) return createJsonErrorResponse('INVALID_SETTINGS', 400)
        try {
          // Naming the key even when it is absent is what removes it.
          return createJsonResponse(
            await writeAuditSettings({ forceLocale: body.data.forceLocale }),
          )
        } catch {
          return createJsonErrorResponse('Failed to save settings', 500)
        }
      },
    },
  },
})
