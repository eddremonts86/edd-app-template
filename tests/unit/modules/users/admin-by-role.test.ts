import { PgDialect } from 'drizzle-orm/pg-core'
import { describe, expect, it, vi } from 'vite-plus/test'
import { getCurrentAppUser, listUserIdsByRoles } from '@/modules/users/api/current-user.server'

const db = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  where: vi.fn(),
}))

vi.mock('@/shared/lib/db/load', () => ({
  loadDb: async () => ({
    select: () => ({
      from: () => ({
        where: (condition: unknown) => {
          db.where(condition)
          return Object.assign(Promise.resolve(db.rows), { limit: async () => db.rows })
        },
      }),
    }),
  }),
}))

// The session claims every name, address and role an admin could have.
vi.mock('@/shared/lib/auth/server', () => ({
  requireAuthUser: async () => ({
    provider: 'better-auth',
    userId: 'auth-1',
    email: 'admin@example.com',
    name: 'admin',
    role: 'admin',
  }),
}))

describe('roles', () => {
  it.each(['user', 'admin', 'super_admin'])(
    'go by the profile, not by what the session claims: %s',
    async (role) => {
      db.rows = [{ id: '1', name: 'admin', email: 'admin@example.com', role }]

      await expect(getCurrentAppUser()).resolves.toMatchObject({ roleKey: role })
    },
  )

  it('picks notification recipients by role and nothing else', async () => {
    db.rows = [{ id: '7' }]

    await expect(listUserIdsByRoles(['super_admin', 'admin'])).resolves.toEqual(['7'])

    const query = new PgDialect().sqlToQuery(db.where.mock.calls.at(-1)?.[0])
    expect(query).toMatchObject({
      sql: '"users"."role" in ($1, $2)',
      params: ['super_admin', 'admin'],
    })
  })
})
