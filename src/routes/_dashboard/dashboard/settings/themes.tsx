import { createFileRoute, redirect } from '@tanstack/react-router'

// Themes live in Appearance now; saved links still arrive.
export const Route = createFileRoute('/_dashboard/dashboard/settings/themes')({
  beforeLoad: () => {
    throw redirect({ to: '/dashboard/settings/system', replace: true })
  },
})
