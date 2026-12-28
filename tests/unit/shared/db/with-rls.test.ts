import { PgDialect } from 'drizzle-orm/pg-core'
import { describe, expect, it, vi } from 'vite-plus/test'
import { withRls } from '@/shared/lib/db/with-rls'

const execute = vi.hoisted(() => vi.fn())
vi.mock('@/shared/lib/db/load', () => ({
  loadDb: async () => ({
    transaction: (run: (tx: unknown) => unknown) => run({ execute }),
  }),
}))

describe('withRls', () => {
  it('sets the user with a bound parameter, which SET cannot take', async () => {
    await expect(withRls('user-1', async () => 'done')).resolves.toBe('done')

    const query = new PgDialect().sqlToQuery(execute.mock.calls[0]?.[0])
    expect(query).toMatchObject({
      sql: "select set_config('app.current_user_id', $1, true)",
      params: ['user-1'],
    })
  })
})
