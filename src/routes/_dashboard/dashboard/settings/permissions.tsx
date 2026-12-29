import { createFileRoute } from '@tanstack/react-router'
import { AccessPage } from '@/modules/users'

export const Route = createFileRoute('/_dashboard/dashboard/settings/permissions')({
  head: () => ({ meta: [{ title: 'Permissions · edd App Template' }] }),
  component: AccessPage,
})
