import { createFileRoute } from '@tanstack/react-router'
import { PermissionsPage } from '@/modules/settings'

export const Route = createFileRoute('/_dashboard/dashboard/settings/permissions')({
  head: () => ({ meta: [{ title: 'Permissions · edd App Template' }] }),
  component: PermissionsPage,
})
