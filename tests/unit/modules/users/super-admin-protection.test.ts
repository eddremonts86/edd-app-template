import { describe, expect, it, vi } from 'vite-plus/test'
import { canEditUser } from '@/modules/users/model/permissions'

vi.mock('@/shared/lib/db/index', () => ({ getDb: () => ({}) }))

describe('an admin cannot take over a super admin', () => {
  it('through the app', () => {
    expect(canEditUser('admin', 'super_admin')).toBe(false)
    expect(canEditUser('admin', 'user')).toBe(true)
    expect(canEditUser('super_admin', 'super_admin')).toBe(true)
  })

  it("through the auth library's admin endpoints", async () => {
    const { auth } = await import('@/shared/lib/auth/better-auth.server')
    const plugin = auth.options.plugins.find((candidate) => candidate.id === 'admin')
    const role = (
      plugin as {
        options: { roles: Record<string, typeof import('better-auth/plugins/admin/access').userAc> }
      }
    ).options.roles.admin
    for (const action of ['list', 'set-password', 'set-role', 'impersonate'] as const) {
      expect(role.authorize({ user: [action] }).success).toBe(false)
    }
  })
})
