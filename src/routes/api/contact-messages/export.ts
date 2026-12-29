import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/contact-messages/export')({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const { exportContactMessages } = await import('@/modules/contact-messages/server')
        return exportContactMessages(request)
      },
    },
  },
})
