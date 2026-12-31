import { createServerFn } from '@tanstack/react-start'
import { requirePermission } from '@/shared/lib/auth/authorize'
import { requireAuthUser } from '@/shared/lib/auth/server'
import { isE2E } from '@/shared/lib/env'

/** The state of the caller's own subscription, or null without one. */
export const getMyPlanFn = createServerFn({ method: 'GET' }).handler(async ({ context }) => {
  if (isE2E) return null
  await requirePermission(context, 'billing.read')
  const { userId } = await requireAuthUser()
  // On the server only: in the browser this barrel would bring Stripe's library with it.
  const { summarizeBilling } = await import('@/modules/billing')
  return (await summarizeBilling(userId))?.status ?? null
})
