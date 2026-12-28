import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { ResetPasswordPage } from '@/modules/auth'
import { isBetterAuthEnabled } from '@/shared/lib/auth/config'
import { searchText } from '@/shared/lib/table/search'

export const Route = createFileRoute('/auth_/reset-password')({
  validateSearch: z.object({ token: searchText, error: searchText }),
  // Under Clerk alone the passwords are Clerk's, and so is resetting them.
  beforeLoad: () => {
    if (!isBetterAuthEnabled()) throw redirect({ to: '/auth' })
  },
  component: ResetPasswordRoute,
})

function ResetPasswordRoute() {
  const { token, error } = Route.useSearch()
  return <ResetPasswordPage token={error ? undefined : token} />
}
