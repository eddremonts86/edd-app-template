import { createFileRoute } from '@tanstack/react-router'
import { handleChatPost } from '@/modules/ai/server'

export const Route = createFileRoute('/api/ai/chat')({
  component: () => null,
  server: {
    handlers: {
      POST: handleChatPost,
    },
  },
})
