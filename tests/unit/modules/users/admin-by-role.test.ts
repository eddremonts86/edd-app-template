import { describe, expect, it, vi } from 'vite-plus/test'
import { getCurrentAppUser } from '@/modules/users/api/current-user.server'

const db = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
}))

vi.mock('@/shared/lib/db/load', () => ({
  loadDb: async () => ({
    select: () => ({
      from: () => ({
        where: () => ({ limit: async () => db.rows }),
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
  it.each(['user', 'admin', 'super_admin', 'role-made-in-the-app'])(
    'go by the profile, not by what the session claims: %s',
    async (role) => {
      db.rows = [{ id: '1', name: 'admin', email: 'admin@example.com', role }]

      await expect(getCurrentAppUser()).resolves.toMatchObject({ roleKey: role })
    },
  )
})
