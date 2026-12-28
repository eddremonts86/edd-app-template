// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { getPermissionsFn, savePermissionsFn } from '@/modules/settings/api/permissions.fn'
import { permissions, rolePermissions } from '@/shared/lib/db/schema'

const mocks = vi.hoisted(() => ({
  requireSuperAdmin: vi.fn(),
  granted: { admin: ['users.read'], user: [] as string[] },
  written: [] as Array<[string, unknown, unknown?]>,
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
        return async (input?: { data?: unknown }) => run({ data: own?.parse(input?.data) })
      },
    }
    return builder
  },
}))
vi.mock('@/shared/lib/auth/authorize', () => ({
  requireSuperAdmin: mocks.requireSuperAdmin,
  listPermissions: async (role: 'admin' | 'user') => mocks.granted[role],
}))
vi.mock('@/shared/lib/auth/server', () => ({
  requireAuthUser: async () => ({ email: 'boss@example.com', userId: '1' }),
}))
vi.mock('@/shared/lib/db/load', () => ({ loadDb: mocks.loadDb }))

const name = (table: unknown) =>
  table === permissions ? 'permissions' : table === rolePermissions ? 'grants' : 'history'

const tx = {
  delete: (table: unknown) => ({
    where: async () => void mocks.written.push(['delete', name(table)]),
  }),
  insert: (table: unknown) => ({
    values: (row: unknown) => {
      mocks.written.push(['insert', name(table), row])
      const done = Promise.resolve()
      return Object.assign(done, {
        onConflictDoNothing: () => done,
        onConflictDoUpdate: () => done,
      })
    },
  }),
}

describe('permissions page server functions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.written.length = 0
    mocks.requireSuperAdmin.mockResolvedValue(undefined)
    mocks.loadDb.mockResolvedValue({ transaction: (run: (t: typeof tx) => unknown) => run(tx) })
  })

  it.each([
    ['read', () => getPermissionsFn()],
    [
      'save',
      () =>
        savePermissionsFn({ data: [{ role: 'user', permission: 'users.read', allowed: true }] }),
    ],
  ])('refuses to %s for anyone but a super admin', async (_name, call) => {
    mocks.requireSuperAdmin.mockRejectedValue(new Error('Forbidden'))

    await expect(call()).rejects.toThrow('Forbidden')
    expect(mocks.loadDb).not.toHaveBeenCalled()
  })

  it.each([
    { role: 'user', permission: 'database.admin', allowed: true },
    { role: 'super_admin', permission: 'users.read', allowed: false },
  ])('rejects %o', async (change) => {
    await expect(savePermissionsFn({ data: [change as never] })).rejects.toThrow()
    expect(mocks.written).toEqual([])
  })

  it('stores an override, drops one that matches the default, and records both', async () => {
    mocks.granted.admin = []

    await expect(
      savePermissionsFn({
        data: [
          { role: 'user', permission: 'users.read', allowed: true },
          // The module's default for an admin: no row needed.
          { role: 'admin', permission: 'users.read', allowed: true },
          // Already so.
          { role: 'user', permission: 'users.create', allowed: false },
        ],
      }),
    ).resolves.toEqual({ saved: 2 })

    expect(mocks.written.map(([action, table]) => `${action} ${table}`)).toEqual([
      'insert permissions',
      'insert grants',
      'delete grants',
      'insert history',
    ])
    expect(mocks.written.at(-1)?.[2]).toEqual([
      expect.objectContaining({ role: 'user', allowed: true, changedBy: 'boss@example.com' }),
      expect.objectContaining({ role: 'admin', permissionId: 'users.read' }),
    ])
  })
})
