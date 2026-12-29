import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import type { UsageRow } from '@/modules/ai/audit'
import { readUsage } from '@/modules/ai/server/usage-store'
import { requirePermission } from '@/shared/lib/auth/authorize'
import { requireAuthUser } from '@/shared/lib/auth/server'
import { isE2E } from '@/shared/lib/env'

/** What the caller has used, whoever they are. Takes no user, so nobody can ask for another's. */
export const getMyAiUsageFn = createServerFn({ method: 'GET' })
  .validator(z.void())
  .handler(async ({ context }): Promise<UsageRow[]> => {
    if (isE2E) return []
    await requirePermission(context, 'ai_chat.use')
    const { userId } = await requireAuthUser()
    return readUsage(userId)
  })

/** What everybody has used, summed by day and provider and without saying who. */
export const getAllAiUsageFn = createServerFn({ method: 'GET' }).handler(
  async ({ context }): Promise<UsageRow[]> => {
    if (isE2E) return []
    await requirePermission(context, 'ai_log.read_all')
    return readUsage()
  },
)
