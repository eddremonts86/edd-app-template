// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { permissionCatalogue } from '@/modules/core/permissions'
import {
  can,
  listPermissions,
  listUserIdsWithPermission,
  listUserPermissions,
} from '@/shared/lib/auth/authorize'

// The profile's role, and the rows stored in role_permissions.
const stored = vi.hoisted(() => ({
  role: 'user',
  rows: [] as Array<{ role: string; permissionId: string; allowed: boolean }>,
  // Rows of user_permissions, and everyone there is.
  own: [] as Array<{ userId: string; permissionId: string; allowed: boolean }>,
  people: [] as Array<{ id: string; role: string }>,
}))

vi.mock('@/shared/lib/db/load', async () => {
  const { PgDialect } = await import('drizzle-orm/pg-core')
  const { userPermissions, users } = await import('@/shared/lib/db/schema')
  return {
    loadDb: async () => ({
      select: () => ({
        from: (table: unknown) => ({
          where: (condition: never) => {
            // Equalities: a row matches when it holds all the values. People are asked for by any.
            const { params } = new PgDialect().sqlToQuery(condition)
            const rows =
              table === users
                ? stored.people.length > 0
                  ? stored.people.filter((row) =>
                      [row.id, row.role].some((v) => params.includes(v)),
                    )
                  : [{ role: stored.role }]
                : table === userPermissions
                  ? stored.own.filter((row) =>
                      params.every((value) => value === row.userId || value === row.permissionId),
                    )
                  : stored.rows.filter((row) =>
                      params.every((value) => value === row.role || value === row.permissionId),
                    )
            return Object.assign(Promise.resolve(rows), { limit: async () => rows })
          },
        }),
      }),
    }),
  }
})

// Importing the real one starts the auth library and its database.
vi.mock('@/shared/lib/auth/server', () => ({ requireAuthUser: vi.fn() }))

const override = (role: string, permissionId: string, allowed: boolean) =>
  stored.rows.push({ role, permissionId, allowed })

describe('permissions', () => {
  beforeEach(() => {
    stored.role = 'user'
    stored.rows = []
    stored.own = []
    stored.people = []
  })

  it('gives each role what the modules declare while nothing is stored', async () => {
    await expect(listPermissions('user')).resolves.toEqual([
      'ai_chat.use',
      'billing.read',
      'billing.manage',
    ])
    const admin = await listPermissions('admin')
    expect(admin).toContain('users.read')
    expect(admin).not.toContain('users.delete')
    // What only a super admin could do stays so until somebody grants it.
    for (const id of ['read', 'manage_connections', 'run_migrations']) {
      expect(admin).not.toContain(`database.${id}`)
    }
    expect(admin).not.toContain('ai_settings.manage_connection')
    await expect(listPermissions('super_admin')).resolves.toEqual([...permissionCatalogue.keys()])
  })

  it('lets a stored row grant or take away, and only that permission', async () => {
    override('user', 'users.read', true)
    override('admin', 'users.create', false)

    await expect(can('1', 'users.read')).resolves.toBe(true)
    expect((await listPermissions('user')).sort()).toEqual([
      'ai_chat.use',
      'billing.manage',
      'billing.read',
      'users.read',
    ])
    stored.role = 'admin'
    await expect(can('1', 'users.create')).resolves.toBe(false)
    await expect(can('1', 'users.update')).resolves.toBe(true)
  })

  it('never takes anything from a super admin', async () => {
    stored.role = 'super_admin'
    override('super_admin', 'users.read', false)

    await expect(can('1', 'users.read')).resolves.toBe(true)
  })

  it('puts what was set for the person before their role, for them alone', async () => {
    stored.role = 'admin'
    stored.own = [
      { userId: '1', permissionId: 'users.create', allowed: false },
      { userId: '1', permissionId: 'users.delete', allowed: true },
    ]

    await expect(can('1', 'users.create')).resolves.toBe(false)
    await expect(can('1', 'users.delete')).resolves.toBe(true)
    await expect(can('2', 'users.create')).resolves.toBe(true)
    const held = await listUserPermissions('1', 'admin')
    expect(held).toContain('users.delete')
    expect(held).not.toContain('users.create')
    expect(held).toContain('users.read')

    // Not from a super admin, even with a row left behind.
    stored.role = 'super_admin'
    await expect(can('1', 'users.create')).resolves.toBe(true)
  })

  it('gives a role made in the app only what is stored for it', async () => {
    override('role-support', 'contact_messages.read', true)

    await expect(listPermissions('role-support')).resolves.toEqual(['contact_messages.read'])
    // A role that is gone can do nothing.
    await expect(listPermissions('role-deleted')).resolves.toEqual([])
  })

  it('finds everyone who holds a permission, by role or by exception', async () => {
    override('admin', 'contact_messages.read', false)
    override('role-support', 'contact_messages.read', true)
    stored.people = [
      { id: 'boss', role: 'super_admin' },
      { id: 'admin', role: 'admin' },
      { id: 'agent', role: 'role-support' },
      { id: 'agent-without', role: 'role-support' },
      { id: 'user', role: 'user' },
      { id: 'user-with', role: 'user' },
    ]
    stored.own = [
      { userId: 'agent-without', permissionId: 'contact_messages.read', allowed: false },
      { userId: 'boss', permissionId: 'contact_messages.read', allowed: false },
      { userId: 'user-with', permissionId: 'contact_messages.read', allowed: true },
    ]

    await expect(listUserIdsWithPermission('contact_messages.read')).resolves.toEqual([
      'boss',
      'agent',
      'user-with',
    ])
  })
})
