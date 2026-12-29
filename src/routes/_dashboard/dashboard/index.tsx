import { createFileRoute } from '@tanstack/react-router'
import { DashboardPage, panelSearchSchema } from '@/modules/dashboard'

export const Route = createFileRoute('/_dashboard/dashboard/')({
  head: () => ({ meta: [{ title: 'Dashboard · edd App Template' }] }),
  validateSearch: panelSearchSchema,
  component: DashboardPage,
})
