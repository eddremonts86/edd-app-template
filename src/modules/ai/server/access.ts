import { createJsonErrorResponse } from './http'

/**
 * What an API route must answer instead of serving the request, or null when the
 * caller may go on. Without a permission, a signed-in session is enough.
 */
export async function refuseAccess(permission?: string): Promise<Response | null> {
  try {
    if (permission) {
      const { requirePermission } = await import('@/shared/lib/auth/authorize')
      await requirePermission({}, permission)
    } else {
      const { requireAuthUser } = await import('@/shared/lib/auth/server')
      await requireAuthUser()
    }
    return null
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message !== 'Unauthorized' && message !== 'Forbidden') throw error
    return createJsonErrorResponse(message, message === 'Unauthorized' ? 401 : 403)
  }
}
