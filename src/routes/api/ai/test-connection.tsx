import { createFileRoute } from '@tanstack/react-router'
import type { AiConfigFormData } from '@/modules/ai/config'

export const Route = createFileRoute('/api/ai/test-connection')({
  component: () => null,
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { refuseAccess } = await import('@/modules/ai/server')
        const refusal = await refuseAccess('ai_settings.update')
        if (refusal) return refusal

        try {
          const {
            createJsonErrorResponse,
            createJsonResponse,
            isAllowedProviderUrl,
            mayEditConnection,
            testProviderConnection,
            withConfiguredConnection,
          } = await import('@/modules/ai/server')

          let config = (await request.json()) as AiConfigFormData | null
          if (config?.provider && !(await mayEditConnection())) {
            config = await withConfiguredConnection(config)
          }

          if (!config || !config.provider) {
            return createJsonErrorResponse('INVALID_CONFIG', 400)
          }
          if (!isAllowedProviderUrl(config.baseUrl)) {
            return createJsonErrorResponse('INVALID_BASE_URL', 400)
          }

          return createJsonResponse(await testProviderConnection(config))
        } catch (error) {
          const { createJsonErrorResponse, getErrorMessage } = await import('@/modules/ai/server')
          return createJsonErrorResponse(getErrorMessage(error), 500, { success: false })
        }
      },
    },
  },
})
