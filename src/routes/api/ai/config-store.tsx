import { createFileRoute } from '@tanstack/react-router'
import type { AiConfigStore } from '@/modules/ai/config'

async function handleConfigStoreWrite(request: Request): Promise<Response> {
  const { refuseAccess } = await import('@/modules/ai/server')
  const refusal = await refuseAccess('ai_settings.update')
  if (refusal) return refusal

  try {
    const { createJsonResponse, isSuperAdmin, maskKeys, writePersistedAiConfig } =
      await import('@/modules/ai/server')
    const { aiConfigStoreSchema } = await import('@/modules/ai/config')
    const body = aiConfigStoreSchema.safeParse(await request.json().catch(() => null))
    if (!body.success) {
      const fields = body.error.issues.map((issue) => issue.path.join('.')).join(', ')
      return createJsonResponse(
        { error: 'Invalid configuration', message: `Invalid AI configuration: ${fields}` },
        400,
      )
    }
    // Only the providers sent are saved; the others keep their defaults when read.
    const store = body.data as AiConfigStore
    const saved = await writePersistedAiConfig(store, { connection: await isSuperAdmin() })

    // Recorded here, from what was saved and who was signed in, not from what a browser reports.
    const { logAudit } = await import('@/modules/ai/audit')
    const { requireAuthUser } = await import('@/shared/lib/auth/server')
    const actor = await requireAuthUser()
    await logAudit({
      timestamp: new Date().toISOString(),
      locale: '',
      query: 'AI settings saved',
      providerId: saved.activeProvider,
      model: saved.providers[saved.activeProvider]?.parameters.model ?? '',
      contextLength: 0,
      user: actor.email ?? actor.userId,
    }).catch(() => undefined)
    return createJsonResponse(maskKeys(saved))
  } catch (error) {
    const { createJsonErrorResponse, getErrorMessage } = await import('@/modules/ai/server')
    return createJsonErrorResponse('Failed to save config', 500, {
      details: getErrorMessage(error),
    })
  }
}

export const Route = createFileRoute('/api/ai/config-store')({
  component: () => null,
  server: {
    handlers: {
      GET: async () => {
        const { refuseAccess } = await import('@/modules/ai/server')
        const refusal = await refuseAccess('ai_settings.read')
        if (refusal) return refusal

        try {
          const { createJsonResponse, maskKeys, readPersistedAiConfigOrEmpty } =
            await import('@/modules/ai/server')
          return createJsonResponse(maskKeys(await readPersistedAiConfigOrEmpty()))
        } catch (error) {
          const { createAiConfigReadErrorPayload, createJsonResponse } =
            await import('@/modules/ai/server')
          return createJsonResponse(createAiConfigReadErrorPayload(error), 500)
        }
      },
      POST: async ({ request }: { request: Request }) => handleConfigStoreWrite(request),
      PUT: async ({ request }: { request: Request }) => handleConfigStoreWrite(request),
    },
  },
})
