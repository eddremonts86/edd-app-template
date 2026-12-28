import { createFileRoute } from '@tanstack/react-router'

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
        const refusal = await denied('site_settings.read')
        if (refusal) return refusal
        const { createJsonResponse, readAuditData } = await import('@/modules/ai/server')
        return createJsonResponse(await readAuditData())
      },
      POST: async ({ request }: { request: Request }) => {
        const refusal = await denied('site_settings.update')
        if (refusal) return refusal
        try {
          const { createJsonResponse, writeAuditSettings } = await import('@/modules/ai/server')
          const body = (await request.json()) as Record<string, unknown>
          const updated = await writeAuditSettings(body)
          return createJsonResponse(updated)
        } catch {
          const { createJsonErrorResponse } = await import('@/modules/ai/server')
          return createJsonErrorResponse('Failed to save settings', 500)
        }
      },
    },
  },
})
