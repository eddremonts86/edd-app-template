export const BUILT_IN_ROLES = ['super_admin', 'admin', 'user'] as const

/** A built-in role, or the key of one made in the app. */
export type AppRoleKey = (typeof BUILT_IN_ROLES)[number] | (string & {})

export const isBuiltInRole = (key: string) => (BUILT_IN_ROLES as readonly string[]).includes(key)

export function normalizeRoleKey(roleLike?: string | null): AppRoleKey {
  // A role that no longer exists stays as it is, and can do nothing.
  return roleLike || 'user'
}

/**
 * Accepts either a raw string role or an object with `role` / `isAdmin` shape
 * (kept for compatibility with the existing UserProvider).
 */
export function getAppRoleKey(roleLike?: unknown): AppRoleKey {
  if (typeof roleLike === 'string') return normalizeRoleKey(roleLike)
  if (!roleLike || typeof roleLike !== 'object') return 'user'
  const obj = roleLike as {
    roleKey?: string | null
    role?: string | null
    isAdmin?: boolean | null
  }
  if (typeof obj.roleKey === 'string') return normalizeRoleKey(obj.roleKey)
  if (typeof obj.role === 'string') return normalizeRoleKey(obj.role)
  return obj.isAdmin ? 'admin' : 'user'
}

export function isSuperAdminRole(roleKey: AppRoleKey): boolean {
  return roleKey === 'super_admin'
}
