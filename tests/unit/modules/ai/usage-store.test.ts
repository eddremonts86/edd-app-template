// @vitest-environment node
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { expect, it, vi } from 'vite-plus/test'
import { recordUsage } from '@/modules/ai/server/usage-store'

const sent = vi.hoisted(() => [] as Array<{ query: string; params: unknown[] }>)

vi.mock('@/shared/lib/db/load', () => ({
  // Never connects: it writes down the statement and then fails.
  loadDb: async () =>
    drizzle(postgres('postgres://localhost:1/none', { connect_timeout: 1 }), {
      logger: { logQuery: (query, params) => void sent.push({ query, params }) },
    }),
}))

it('adds to the row of the day in the database, instead of writing back a sum of its own', async () => {
  await recordUsage('user-1', {
    timestamp: '2026-12-29T23:59:00.000Z',
    locale: 'es',
    query: 'something private',
    providerId: 'ollama',
    model: 'm',
    user: 'me@example.com',
    promptTokens: 12,
  }).catch(() => undefined)

  expect(sent[0]!.query).toContain('on conflict ("day","provider_id","user_id") do update')
  expect(sent[0]!.query).toContain('"prompt_tokens" = "ai_usage"."prompt_tokens" + ')
  expect(sent[0]!.params).toEqual(['2026-12-29', 'ollama', 'user-1', 1, 12, 0, 12, 0])
})
