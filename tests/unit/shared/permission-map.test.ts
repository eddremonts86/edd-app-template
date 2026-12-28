import { describe, expect, it } from 'vite-plus/test'
import { hasPermissionForRole } from '@/shared/lib/auth/permission-map'

describe('role user', () => {
  it("cannot read other people's data", () => {
    expect(hasPermissionForRole('user', 'users.read')).toBe(false)
    expect(hasPermissionForRole('user', 'contact_messages.read')).toBe(false)
    expect(hasPermissionForRole('admin', 'contact_messages.read')).toBe(true)
  })
})
