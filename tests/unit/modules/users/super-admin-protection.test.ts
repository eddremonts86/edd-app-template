import { describe, expect, it, vi } from 'vite-plus/test'
import { covers, outranks } from '@/modules/users/model/access'

vi.mock('@/shared/lib/db/index', () => ({ getDb: () => ({}) }))

describe('an admin cannot take over a super admin', () => {
  it('through the app', () => {
    const boss = { role: 'super_admin', permissions: [] }
    const admin = { role: 'admin', permissions: ['users.read', 'users.update'] }
    expect(covers(admin, boss)).toBe(false)
    expect(outranks(admin, boss)).toBe(false)
    expect(covers(boss, boss)).toBe(true)
  })

  it('and nobody reaches an account or a role that can do more than they can', () => {
    const editor = { role: 'role-a', permissions: ['users.read', 'users.update'] }
    const less = { role: 'role-b', permissions: ['users.read'] }
    const other = { role: 'user', permissions: ['billing.read'] }
    expect([covers(editor, less), covers(less, editor), covers(editor, other)]).toEqual([
      true,
      false,
      false,
    ])
    // Equals may change each other, but not how the other signs in.
    expect([covers(editor, editor), outranks(editor, editor), outranks(editor, less)]).toEqual([
      true,
      false,
      true,
    ])
  })

  it("through the auth library's admin endpoints", async () => {
    const { auth } = await import('@/shared/lib/auth/better-auth.server')
    const plugin = auth.options.plugins.find((candidate) => candidate.id === 'admin')
    const role = (
      plugin as {
        options: { roles: Record<string, typeof import('better-auth/plugins/admin/access').userAc> }
      }
    ).options.roles.admin
    // A role made in the app is unknown there, and an unknown role may do nothing.
    expect(Object.keys((plugin as { options: { roles: object } }).options.roles)).toEqual([
      'admin',
      'user',
    ])
    for (const action of ['list', 'set-password', 'set-role', 'impersonate'] as const) {
      expect(role.authorize({ user: [action] }).success).toBe(false)
    }
  })
})
