import { createFileRoute } from '@tanstack/react-router'
import { SystemInfoPage, systemSearchSchema } from '@/modules/dashboard'

export const Route = createFileRoute('/_dashboard/dashboard/system')({
  head: () => ({ meta: [{ title: 'System info · edd App Template' }] }),
  validateSearch: systemSearchSchema,
  component: SystemInfoPage,
})
