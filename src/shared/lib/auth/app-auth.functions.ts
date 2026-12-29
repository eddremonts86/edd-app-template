import { createServerFn } from '@tanstack/react-start'
import { getAuthUser, requireAuthUser } from './server'

export const getAppAuthSession = createServerFn({ method: 'GET' }).handler(async () => {
  return await getAuthUser()
})

export const ensureAppAuthSession = createServerFn({ method: 'GET' }).handler(async () => {
  return await requireAuthUser()
})

/** Whether a reset link can reach anyone, so the screen never claims a mail that cannot go out. */
export const getPasswordResetAvailability = createServerFn({ method: 'GET' }).handler(async () => {
  const { isEmailConfigured } = await import('@/modules/email')
  return { available: isEmailConfigured() }
})
