import { createServerFn } from '@tanstack/react-start'
import { requirePermission } from '@/shared/lib/auth/authorize'
import { isE2E } from '@/shared/lib/env'
import type { SystemFailure, SystemHealth } from '../model/system'

export const getSystemHealthFn = createServerFn({ method: 'GET' }).handler(
  async ({ context }): Promise<SystemHealth> => {
    const asOf = new Date().toISOString()
    if (isE2E) return { asOf, services: [{ kind: 'database', state: 'ok', latencyMs: 1 }] }
    await requirePermission(context, 'system.read')
    const { checkServices } = await import('../server/health.server')
    return { asOf, services: await checkServices() }
  },
)

export const getSystemFailuresFn = createServerFn({ method: 'GET' }).handler(
  async ({ context }): Promise<SystemFailure[]> => {
    if (isE2E) return []
    await requirePermission(context, 'system.read')
    const { listFailures } = await import('@/shared/lib/observability/error-store')
    return (await listFailures()).map((row) => ({
      ...row,
      firstSeenAt: row.firstSeenAt.toISOString(),
      lastSeenAt: row.lastSeenAt.toISOString(),
    }))
  },
)
