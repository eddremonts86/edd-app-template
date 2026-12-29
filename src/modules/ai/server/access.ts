import { createJsonErrorResponse } from './http'

/** The 401 or 403 a failed guard stands for, or null when it passes. */
async function refusalOf(guard: () => Promise<unknown>): Promise<Response | null> {
  try {
    await guard()
    return null
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message !== 'Unauthorized' && message !== 'Forbidden') throw error
    return createJsonErrorResponse(message, message === 'Unauthorized' ? 401 : 403)
  }
}

/**
 * What an API route must answer instead of serving the request, or null when the
 * caller may go on. Without a permission, a signed-in session is enough.
 */
export function refuseAccess(permission?: string): Promise<Response | null> {
  return refusalOf(async () => {
    if (permission) {
      const { requirePermission } = await import('@/shared/lib/auth/authorize')
      await requirePermission({}, permission)
    } else {
      const { requireAuthUser } = await import('@/shared/lib/auth/server')
      await requireAuthUser()
    }
  })
}

/** Whether the caller may change where the chats are sent: address, endpoints and keys. */
export async function isSuperAdmin(): Promise<boolean> {
  const { requireSuperAdmin } = await import('@/shared/lib/auth/authorize')
  return (await refusalOf(requireSuperAdmin)) === null
}

const WINDOW_MS = 60_000
const DEFAULT_PER_MINUTE = 20

// ponytail: counted in this process. With several instances, each allows the
// limit; move the counter to the database or a shared store when that matters.
const usage = new Map<string, { count: number; resetAt: number }>()

/** AI_RATE_LIMIT_PER_MINUTE; 0 turns the limit off. */
function limitPerMinute(): number {
  const value = Number(process.env.AI_RATE_LIMIT_PER_MINUTE || DEFAULT_PER_MINUTE)
  return Number.isInteger(value) && value >= 0 ? value : DEFAULT_PER_MINUTE
}

function overLimit(userId: string): Response | null {
  const limit = limitPerMinute()
  if (limit === 0) return null

  const now = Date.now()
  let entry = usage.get(userId)
  if (!entry || entry.resetAt <= now) {
    if (usage.size > 10_000) {
      for (const [id, other] of usage) if (other.resetAt <= now) usage.delete(id)
    }
    entry = { count: 0, resetAt: now + WINDOW_MS }
    usage.set(userId, entry)
  }
  if (++entry.count <= limit) return null

  const response = createJsonErrorResponse('RATE_LIMITED', 429)
  response.headers.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)))
  return response
}

/**
 * For the routes that call a model: the permission to use it, and no more requests
 * than the per-user limit. The local auth bypass is not limited, like it is not guarded.
 */
export async function refuseAiUse(): Promise<Response | null> {
  const { requireAuthUser } = await import('@/shared/lib/auth/server')
  let user: Awaited<ReturnType<typeof requireAuthUser>> | undefined
  const refusal = await refusalOf(async () => {
    user = await requireAuthUser()
    const { requirePermission } = await import('@/shared/lib/auth/authorize')
    await requirePermission({}, 'ai_chat.use')
  })
  if (refusal || !user) return refusal
  return user.provider === 'bypass' ? null : overLimit(user.userId)
}

/** Which model answers, and how much it writes, is only the caller's to say with the permission. */
export async function modelChoice<T extends object>(body: T): Promise<T | Record<string, never>> {
  const { isAllowed } = await import('@/shared/lib/auth/authorize')
  return (await isAllowed('ai_chat.choose_model')) ? body : {}
}
