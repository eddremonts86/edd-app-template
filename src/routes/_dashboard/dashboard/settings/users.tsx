import { createFileRoute } from '@tanstack/react-router'
import { UsersPage, usersSearchSchema } from '@/modules/users'

export const Route = createFileRoute('/_dashboard/dashboard/settings/users')({
  head: () => ({ meta: [{ title: 'Users · edd App Template' }] }),
  validateSearch: usersSearchSchema,
  component: UsersPage,
})
