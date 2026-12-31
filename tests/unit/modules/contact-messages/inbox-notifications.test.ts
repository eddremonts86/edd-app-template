// @vitest-environment node
import { drizzle } from 'drizzle-orm/postgres-js'
import { beforeEach, expect, it, vi } from 'vite-plus/test'
import {
  contactMessageListSchema,
  getInboxNotificationsFn,
  listContactMessages,
} from '@/modules/contact-messages/api/contact-messages.fn'

const mocks = vi.hoisted(() => ({ loadDb: vi.fn() }))
// Runs a server function's validator and handler in the test process.
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    let schema: { parse: (value: unknown) => unknown } | undefined
    const builder = {
      validator: (next: typeof schema) => {
        schema = next
        return builder
      },
      handler: (run: (args: unknown) => unknown) => {
        const own = schema
        return async (input?: { data?: unknown }) =>
          run({ data: own?.parse(input?.data), context: {} })
      },
    }
    return builder
  },
}))
vi.mock('@/shared/lib/auth/server', () => ({ requireAuthUser: async () => ({}) }))
vi.mock('@/shared/lib/db/load', () => ({ loadDb: mocks.loadDb }))
vi.mock('@/shared/lib/auth/authorize', () => ({
  isAllowed: async () => true,
  requirePermission: async () => undefined,
  listUserIdsWithPermission: async () => [],
}))
vi.mock('@/shared/lib/db/table-query', async (original) => ({
  ...(await original<object>()),
  cappedCount: async () => 7,
}))

const queries: string[] = []
beforeEach(() => {
  queries.length = 0
  const db = drizzle.mock({ logger: { logQuery: (query) => queries.push(query) } })
  mocks.loadDb.mockResolvedValue(db)
})

// Newest first and then dropping the read ones left "7 unread" over an empty list.
it('asks for unread messages, not for the newest ones', async () => {
  // The mock driver has no connection; the query is built and logged before it fails.
  await getInboxNotificationsFn({ data: { limit: 8 } }).catch(() => undefined)

  expect(queries[0]).toContain('where "contact_messages"."status" = $1')
})

it('the inbox is everything but the archived, which have their own folder', async () => {
  for (const folder of ['inbox', 'archived']) {
    const query = contactMessageListSchema.parse({ filters: { folder } })
    await listContactMessages(query).catch(() => undefined)
  }

  expect(queries[0]).toContain('"contact_messages"."status" <> $1')
  expect(queries[1]).toContain('"contact_messages"."status" = $1')
})
