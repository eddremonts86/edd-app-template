import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { ThemeGallery } from '@/modules/settings'

export const Route = createFileRoute('/theme-preview')({
  validateSearch: z.object({ mode: z.enum(['light', 'dark']).catch('light') }),
  head: () => ({ meta: [{ name: 'robots', content: 'noindex' }] }),
  component: ThemePreviewRoute,
})

function ThemePreviewRoute() {
  return <ThemeGallery mode={Route.useSearch().mode} />
}
