import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { getDashboardStatsFn } from '@/modules/dashboard/api/dashboard.fn'
import { syncAuthenticatedUserFn } from '@/modules/users/api/users.fn'

const mocks = vi.hoisted(() => ({
  requireAuthUser: vi.fn(),
  inserted: vi.fn(),
  loadDb: vi.fn(),
}))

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
vi.mock('@/shared/lib/auth/server', () => ({ requireAuthUser: mocks.requireAuthUser }))
vi.mock('@/shared/lib/db/load', () => ({ loadDb: mocks.loadDb }))
vi.mock('@/shared/lib/env', () => ({ isE2E: false }))

/** A database with no profiles yet. */
const emptyDb = {
  select: () => ({
    from: () => ({ where: () => Object.assign(Promise.resolve([]), { limit: async () => [] }) }),
  }),
  insert: () => ({
    values: (row: Record<string, unknown>) => {
      mocks.inserted(row)
      const now = new Date()
      return { returning: async () => [{ ...row, createdAt: now, updatedAt: now }] }
    },
  }),
}

const extra = {
  name: 'Sam',
  provider: 'better-auth' as const,
  providerUserId: 'auth-other',
  email: 'other@example.com',
}

describe('server functions use the signed-in session', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.loadDb.mockResolvedValue(emptyDb)
    mocks.requireAuthUser.mockResolvedValue({
      provider: 'better-auth',
      userId: 'auth-sam',
      email: 'sam@example.com',
    })
  })

  it('takes the synced account from the session', async () => {
    await syncAuthenticatedUserFn({ data: extra })

    expect(mocks.inserted).toHaveBeenCalledWith(
      expect.objectContaining({
        authUserId: 'auth-sam',
        email: 'sam@example.com',
        provider: 'better-auth',
      }),
    )
  })

  it('tells a Clerk session what its profile role may do', async () => {
    const profile = {
      id: '1',
      role: 'admin',
      provider: 'clerk',
      authUserId: 'clerk-sam',
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    mocks.requireAuthUser.mockResolvedValue({
      provider: 'clerk',
      userId: 'clerk-sam',
      email: 'sam@example.com',
    })
    mocks.loadDb.mockResolvedValue({
      select: () => ({
        from: () => ({
          // The profile is found; nothing is stored in role_permissions.
          where: () => Object.assign(Promise.resolve([]), { limit: async () => [profile] }),
        }),
      }),
    })

    await expect(syncAuthenticatedUserFn({ data: extra })).resolves.toMatchObject({
      roleKey: 'admin',
      permissions: expect.arrayContaining(['users.read']),
    })
  })

  it.each([
    ['profile sync', () => syncAuthenticatedUserFn({ data: extra })],
    ['dashboard statistics', () => getDashboardStatsFn({ data: undefined })],
  ])('refuses %s without a session', async (_name, call) => {
    mocks.requireAuthUser.mockRejectedValue(new Error('Unauthorized'))

    await expect(call()).rejects.toThrow('Unauthorized')
    expect(mocks.loadDb).not.toHaveBeenCalled()
  })
})
