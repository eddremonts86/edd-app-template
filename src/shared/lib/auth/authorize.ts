import { and, eq, inArray, or } from 'drizzle-orm'
import { hasDefaultPermission, permissionCatalogue } from '@/modules/core/permissions'
import { getCurrentAppUser, requireCurrentAppUser } from '@/modules/users/api/current-user.server'
import { BUILT_IN_ROLES, type AppRoleKey } from '@/modules/users/model/permissions'
import { loadDb } from '@/shared/lib/db/load'
import { rolePermissions, userPermissions, users } from '@/shared/lib/db/schema'
import { requireAuthUser } from './server'

/** What was set for the person comes first, then for their role, then the module's default. */
export async function can(userId: string, permission: string): Promise<boolean> {
  const db = await loadDb()

  const [userRow] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)
  if (!userRow) return false
  if (userRow.role === 'super_admin') return true

  const [own] = await db
    .select({ allowed: userPermissions.allowed })
    .from(userPermissions)
    .where(and(eq(userPermissions.userId, userId), eq(userPermissions.permissionId, permission)))
    .limit(1)
  if (own) return own.allowed

  const [override] = await db
    .select({ allowed: rolePermissions.allowed })
    .from(rolePermissions)
    .where(
      and(eq(rolePermissions.role, userRow.role), eq(rolePermissions.permissionId, permission)),
    )
    .limit(1)

  return override ? override.allowed : hasDefaultPermission(userRow.role, permission)
}

/** Every declared permission the role holds, for the screens to show what will work. */
export async function listPermissions(role: AppRoleKey): Promise<string[]> {
  const declared = [...permissionCatalogue.keys()]
  if (role === 'super_admin') return declared

  const db = await loadDb()
  const rows = await db
    .select({ permissionId: rolePermissions.permissionId, allowed: rolePermissions.allowed })
    .from(rolePermissions)
    .where(eq(rolePermissions.role, role))
  const overrides = new Map(rows.map((row) => [row.permissionId, row.allowed]))

  return declared.filter(
    (permission) => overrides.get(permission) ?? hasDefaultPermission(role, permission),
  )
}

/** What a person can do: what was set for them wins over their role. */
export function applyExceptions(
  fromRole: readonly string[],
  own: ReadonlyArray<{ permissionId: string; allowed: boolean }>,
): string[] {
  const set = new Map(own.map((row) => [row.permissionId, row.allowed]))
  return [...permissionCatalogue.keys()].filter(
    (permission) => set.get(permission) ?? fromRole.includes(permission),
  )
}

/** Every declared permission the person holds: their role's, with their own exceptions. */
export async function listUserPermissions(userId: string, role: AppRoleKey): Promise<string[]> {
  const fromRole = await listPermissions(role)
  if (role === 'super_admin') return fromRole

  const db = await loadDb()
  const rows = await db
    .select({ permissionId: userPermissions.permissionId, allowed: userPermissions.allowed })
    .from(userPermissions)
    .where(eq(userPermissions.userId, userId))
  return applyExceptions(fromRole, rows)
}

/** Everyone who holds a permission: who to notify about what it protects. */
export async function listUserIdsWithPermission(permission: string): Promise<string[]> {
  const db = await loadDb()
  const [byRole, own] = await Promise.all([
    db
      .select({ role: rolePermissions.role, allowed: rolePermissions.allowed })
      .from(rolePermissions)
      .where(eq(rolePermissions.permissionId, permission)),
    db
      .select({ userId: userPermissions.userId, allowed: userPermissions.allowed })
      .from(userPermissions)
      .where(eq(userPermissions.permissionId, permission)),
  ])
  const overrides = new Map(byRole.map((row) => [row.role, row.allowed]))
  const roles = [...new Set([...BUILT_IN_ROLES, ...overrides.keys()])].filter(
    (role) =>
      role === 'super_admin' || (overrides.get(role) ?? hasDefaultPermission(role, permission)),
  )
  const added = own.filter((row) => row.allowed).map((row) => row.userId)
  const denied = new Set(own.filter((row) => !row.allowed).map((row) => row.userId))

  const rows = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(
      added.length > 0
        ? or(inArray(users.role, roles), inArray(users.id, added))
        : inArray(users.role, roles),
    )
  return rows
    .filter((row) => row.role === 'super_admin' || !denied.has(row.id))
    .map((row) => row.id)
}

export async function requirePermission(context: unknown, permission: string): Promise<void> {
  const authUser = await requireAuthUser()
  if (authUser.provider === 'bypass') return

  const contextUserId =
    typeof context === 'object' && context !== null && 'user' in context
      ? (() => {
          const user = (context as { user?: { userId?: string | null } }).user
          return user?.userId ?? null
        })()
      : null

  const appUser = contextUserId ? await getCurrentAppUser() : await requireCurrentAppUser()
  const userId = contextUserId ?? appUser?.id ?? null
  if (!userId) throw new Error('Unauthorized')

  const allowed = await can(userId, permission)
  if (!allowed) throw new Error('Forbidden')
}

/** `requirePermission` as a yes or no, for data that is only one part of an answer. */
export async function isAllowed(permission: string): Promise<boolean> {
  try {
    await requirePermission({}, permission)
    return true
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message !== 'Unauthorized' && message !== 'Forbidden') throw error
    return false
  }
}

/**
 * Stricter guard that only allows the `super_admin` DB role. Used by the page that
 * grants permissions: whoever could be granted it could then grant themselves the rest.
 */
export async function requireSuperAdmin(): Promise<void> {
  const authUser = await requireAuthUser()
  if (authUser.provider === 'bypass') return

  const appUser = await requireCurrentAppUser()
  if (!appUser?.id) throw new Error('Unauthorized')

  const db = await loadDb()
  const [row] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, appUser.id))
    .limit(1)

  if (row?.role !== 'super_admin') throw new Error('Forbidden')
}
