import { createFileRoute } from '@tanstack/react-router'
import { AiConfigForm, aiConfigSearchSchema } from '@/modules/settings'

export const Route = createFileRoute('/_dashboard/dashboard/settings/ia_config')({
  head: () => ({ meta: [{ title: 'AI configuration · edd App Template' }] }),
  validateSearch: aiConfigSearchSchema,
  component: AiConfigForm,
})
