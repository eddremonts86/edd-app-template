import { createFileRoute } from '@tanstack/react-router'

async function handleConfigStoreWrite(request: Request): Promise<Response> {
  const { refuseAccess } = await import('@/modules/ai/server')
  const refusal = await refuseAccess('site_settings.update')
  if (refusal) return refusal

  try {
    const { createJsonResponse, maskKeys, writePersistedAiConfig } =
      await import('@/modules/ai/server')
    const body = await request.json()
    return createJsonResponse(maskKeys(await writePersistedAiConfig(body)))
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
        const refusal = await refuseAccess('site_settings.read')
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
