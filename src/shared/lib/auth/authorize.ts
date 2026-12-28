import { and, eq } from 'drizzle-orm'
import { hasDefaultPermission, permissionCatalogue } from '@/modules/core/permissions'
import { getCurrentAppUser, requireCurrentAppUser } from '@/modules/users/api/current-user.server'
import type { AppRoleKey } from '@/modules/users/model/permissions'
import { loadDb } from '@/shared/lib/db/load'
import { resourceRoles, rolePermissions, users } from '@/shared/lib/db/schema'
import { requireAuthUser } from './server'

/** A stored row overrides the module's default for that role; no row means the default. */
export async function can(userId: string, permission: string): Promise<boolean> {
  const db = await loadDb()

  const [userRow] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)
  if (!userRow) return false
  if (userRow.role === 'super_admin') return true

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

/** Which roles hold a permission: who to notify about what it protects. */
export async function rolesWithPermission(permission: string): Promise<AppRoleKey[]> {
  const db = await loadDb()
  const rows = await db
    .select({ role: rolePermissions.role, allowed: rolePermissions.allowed })
    .from(rolePermissions)
    .where(eq(rolePermissions.permissionId, permission))
  const overrides = new Map(rows.map((row) => [row.role, row.allowed]))

  return (['super_admin', 'admin', 'user'] as const).filter(
    (role) =>
      role === 'super_admin' || (overrides.get(role) ?? hasDefaultPermission(role, permission)),
  )
}

export async function canOnResource(
  userId: string,
  permission: string,
  resourceType: string,
  resourceId: string,
): Promise<boolean> {
  if (await can(userId, permission)) return true

  const db = await loadDb()
  const [resourceGrant] = await db
    .select({ role: resourceRoles.role })
    .from(resourceRoles)
    .innerJoin(rolePermissions, eq(rolePermissions.role, resourceRoles.role))
    .where(
      and(
        eq(resourceRoles.userId, userId),
        eq(resourceRoles.resourceType, resourceType),
        eq(resourceRoles.resourceId, resourceId),
        eq(rolePermissions.permissionId, permission),
        eq(rolePermissions.allowed, true),
      ),
    )
    .limit(1)

  return Boolean(resourceGrant)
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
 * Stricter guard that only allows the `super_admin` DB role. Used by the
 * database-admin module — we cannot rely on `can()` alone because we
 * never want to delegate this surface to a custom rolePermissions row.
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
