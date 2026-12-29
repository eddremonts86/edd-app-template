import { createFileRoute, redirect } from '@tanstack/react-router'
import { usersSearchSchema } from '@/modules/users'

// Users live in the settings now; saved links still arrive, with their filters.
export const Route = createFileRoute('/_dashboard/dashboard/users')({
  validateSearch: usersSearchSchema,
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/dashboard/settings/users', search, replace: true })
  },
})
