import { createFileRoute } from '@tanstack/react-router'
import type { AiConfigFormData } from '@/modules/ai/config'

export const Route = createFileRoute('/api/ai/models')({
  component: () => null,
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { refuseAccess } = await import('@/modules/ai/server')
        const refusal = await refuseAccess('ai_settings.read')
        if (refusal) return refusal

        try {
          const { createJsonResponse, discoverConfiguredProviderModels } =
            await import('@/modules/ai/server')
          const url = new URL(request.url)
          const provider = url.searchParams.get('provider')
          const result = await discoverConfiguredProviderModels(provider)

          return createJsonResponse(result)
        } catch (error) {
          const { createJsonErrorResponse, getErrorMessage } = await import('@/modules/ai/server')
          return createJsonErrorResponse(getErrorMessage(error), 500)
        }
      },
      POST: async ({ request }) => {
        const { refuseAccess } = await import('@/modules/ai/server')
        const refusal = await refuseAccess('ai_settings.update')
        if (refusal) return refusal

        try {
          const {
            createJsonErrorResponse,
            createJsonResponse,
            discoverModelsFromConfig,
            isAllowedProviderUrl,
            mayEditConnection,
            withConfiguredConnection,
          } = await import('@/modules/ai/server')
          let config = (await request.json()) as AiConfigFormData | null
          if (config?.provider && !(await mayEditConnection())) {
            config = await withConfiguredConnection(config)
          }
          if (!config || !isAllowedProviderUrl(config.baseUrl)) {
            return createJsonErrorResponse('INVALID_BASE_URL', 400)
          }
          const result = await discoverModelsFromConfig(config)

          return createJsonResponse(result)
        } catch (error) {
          const { createJsonErrorResponse, getErrorMessage } = await import('@/modules/ai/server')
          return createJsonErrorResponse(getErrorMessage(error), 500)
        }
      },
    },
  },
})
