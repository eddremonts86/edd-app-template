import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/ai/status')({
  component: () => null,
  server: {
    handlers: {
      GET: async () => {
        const { refuseAccess } = await import('@/modules/ai/server')
        const refusal = await refuseAccess()
        if (refusal) return refusal

        try {
          const { createJsonResponse, getProviderStatuses } = await import('@/modules/ai/server')
          const statuses = await getProviderStatuses()
          return createJsonResponse({ statuses })
        } catch (error) {
          const { createJsonErrorResponse, getErrorMessage } = await import('@/modules/ai/server')
          return createJsonErrorResponse(getErrorMessage(error), 500)
        }
      },
    },
  },
})
