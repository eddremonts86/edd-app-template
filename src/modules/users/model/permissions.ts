export type AppRoleKey = 'super_admin' | 'admin' | 'user'

/**
 * Role hierarchy (higher rank = more privileges):
 *   user (0) < admin (1) < super_admin (2)
 *
 * - `user`: regular member, cannot manage other users
 * - `admin`: can manage users and change roles between admin/user
 * - `super_admin`: full system access, can also assign/revoke super_admin
 *
 * Only super_admin can assign super_admin to others. Admins cannot
 * elevate themselves or others to super_admin.
 */
const ROLE_RANK: Record<AppRoleKey, number> = {
  user: 0,
  admin: 1,
  super_admin: 2,
}

export function normalizeRoleKey(roleLike?: string | null): AppRoleKey {
  if (roleLike === 'super_admin') return 'super_admin'
  if (roleLike === 'admin') return 'admin'
  return 'user'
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

// Whether a role may manage users at all is a permission. These say whom: nobody above yourself.
const outranks = (target: AppRoleKey, actor: AppRoleKey) => ROLE_RANK[target] > ROLE_RANK[actor]

/** Can the actor change `target`'s role to `nextRole`? */
export function canAssignRole(
  actor: AppRoleKey,
  target: AppRoleKey,
  nextRole: AppRoleKey,
): boolean {
  return !outranks(target, actor) && !outranks(nextRole, actor)
}

/** Can the actor delete this target user? */
export function canDeleteUser(actor: AppRoleKey, target: AppRoleKey): boolean {
  return !outranks(target, actor)
}

/** Can the actor change `target`'s account at all: name, email, password or role? */
export function canEditUser(actor: AppRoleKey, target: AppRoleKey): boolean {
  return !outranks(target, actor)
}

/** Can the actor set somebody else's password or address? Only from above; super admins too. */
export function canSetCredentials(actor: AppRoleKey, target: AppRoleKey): boolean {
  return actor === 'super_admin' || outranks(actor, target)
}

export function roleRank(roleKey: AppRoleKey): number {
  return ROLE_RANK[roleKey]
}
