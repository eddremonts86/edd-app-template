import { asc, eq, sql, sum } from 'drizzle-orm'
import type { AuditEntry, UsageRow } from '@/modules/ai/audit'
import { loadDb } from '@/shared/lib/db/load'
import { aiUsage } from '../model/schema'

/** Counts one question. Added up by the database, so replies ending together all count. */
export async function recordUsage(userId: string, entry: AuditEntry): Promise<void> {
  const promptTokens = entry.promptTokens ?? 0
  const completionTokens = entry.completionTokens ?? 0
  const db = await loadDb()
  await db
    .insert(aiUsage)
    .values({
      day: entry.timestamp.slice(0, 10),
      providerId: entry.providerId,
      userId,
      questions: 1,
      promptTokens,
      completionTokens,
    })
    .onConflictDoUpdate({
      target: [aiUsage.day, aiUsage.providerId, aiUsage.userId],
      set: {
        questions: sql`${aiUsage.questions} + 1`,
        promptTokens: sql`${aiUsage.promptTokens} + ${promptTokens}`,
        completionTokens: sql`${aiUsage.completionTokens} + ${completionTokens}`,
      },
    })
}

/** Everything used so far by day and provider, the earliest first; of one person when given. */
export async function readUsage(userId?: string): Promise<UsageRow[]> {
  const db = await loadDb()
  return db
    .select({
      day: aiUsage.day,
      providerId: aiUsage.providerId,
      questions: sum(aiUsage.questions).mapWith(Number),
      promptTokens: sum(aiUsage.promptTokens).mapWith(Number),
      completionTokens: sum(aiUsage.completionTokens).mapWith(Number),
    })
    .from(aiUsage)
    .where(userId === undefined ? undefined : eq(aiUsage.userId, userId))
    .groupBy(aiUsage.day, aiUsage.providerId)
    .orderBy(asc(aiUsage.day), asc(aiUsage.providerId))
}
