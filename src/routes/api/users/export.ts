import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/users/export')({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const { exportUsers } = await import('@/modules/users/server')
        return exportUsers(request)
      },
    },
  },
})
