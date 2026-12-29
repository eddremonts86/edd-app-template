// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { permissionCatalogue } from '@/modules/core/permissions'
import { can, listPermissions, rolesWithPermission } from '@/shared/lib/auth/authorize'

// The profile's role, and the rows stored in role_permissions.
const stored = vi.hoisted(() => ({
  role: 'user',
  rows: [] as Array<{ role: string; permissionId: string; allowed: boolean }>,
}))

vi.mock('@/shared/lib/db/load', async () => {
  const { PgDialect } = await import('drizzle-orm/pg-core')
  const { users } = await import('@/shared/lib/db/schema')
  return {
    loadDb: async () => ({
      select: () => ({
        from: (table: unknown) => ({
          where: (condition: never) => {
            // Every filter here is an equality, so a row matches when it holds all the values.
            const { params } = new PgDialect().sqlToQuery(condition)
            const rows =
              table === users
                ? [{ role: stored.role }]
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
  })

  it('gives each role what the modules declare while nothing is stored', async () => {
    await expect(listPermissions('user')).resolves.toEqual(['ai_chat.use'])
    const admin = await listPermissions('admin')
    expect(admin).toContain('users.read')
    expect(admin).not.toContain('users.delete')
    await expect(listPermissions('super_admin')).resolves.toEqual([...permissionCatalogue.keys()])
  })

  it('lets a stored row grant or take away, and only that permission', async () => {
    override('user', 'users.read', true)
    override('admin', 'users.create', false)

    await expect(can('1', 'users.read')).resolves.toBe(true)
    expect((await listPermissions('user')).sort()).toEqual(['ai_chat.use', 'users.read'])
    stored.role = 'admin'
    await expect(can('1', 'users.create')).resolves.toBe(false)
    await expect(can('1', 'users.update')).resolves.toBe(true)
  })

  it('never takes anything from a super admin', async () => {
    stored.role = 'super_admin'
    override('super_admin', 'users.read', false)

    await expect(can('1', 'users.read')).resolves.toBe(true)
  })

  it('names who holds a permission', async () => {
    await expect(rolesWithPermission('contact_messages.read')).resolves.toEqual([
      'super_admin',
      'admin',
    ])
    override('admin', 'contact_messages.read', false)
    override('user', 'contact_messages.read', true)
    await expect(rolesWithPermission('contact_messages.read')).resolves.toEqual([
      'super_admin',
      'user',
    ])
  })
})
