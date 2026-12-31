import { eq, inArray } from 'drizzle-orm'
import { applyExceptions, listPermissions, listUserPermissions } from '@/shared/lib/auth/authorize'
import { requireAuthUser } from '@/shared/lib/auth/server'
import { loadDb } from '@/shared/lib/db/load'
import {
  notifications,
  permissionChanges,
  permissions,
  roles,
  userPermissions,
  users,
} from '@/shared/lib/db/schema'
import type { Access } from '../model/access'
import { isBuiltInRole, type AppRoleKey } from '../model/permissions'
import { getCurrentAppUser } from './current-user.server'

type Db = Awaited<ReturnType<typeof loadDb>>
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
type Change = Omit<typeof permissionChanges.$inferInsert, 'id' | 'changedBy' | 'changedAt'>

export const accessOf = async (id: string, role: AppRoleKey): Promise<Access> => ({
  role,
  // Nothing is compared against a super admin's list.
  permissions: role === 'super_admin' ? [] : await listUserPermissions(id, role),
})

/** What the caller may do, from the profile: a session can carry a stale or foreign role. */
export async function getActor(): Promise<Access> {
  const profile = await getCurrentAppUser()
  return profile ? accessOf(profile.id, profile.roleKey) : { role: 'user', permissions: [] }
}

/** `accessOf` for a page of people, without asking for each of them. */
export async function accessOfAll(
  people: Array<{ id: string; roleKey?: AppRoleKey }>,
): Promise<Access[]> {
  if (people.length === 0) return []
  const db = await loadDb()
  const keys = [...new Set(people.map((person) => person.roleKey ?? 'user'))]
  const [byRole, rows] = await Promise.all([
    Promise.all(keys.map(async (key) => [key, await listPermissions(key)] as const)),
    db
      .select()
      .from(userPermissions)
      .where(
        inArray(
          userPermissions.userId,
          people.map((person) => person.id),
        ),
      ),
  ])
  const fromRole = new Map(byRole)
  return people.map(({ id, roleKey: role = 'user' }) => ({
    role,
    permissions: applyExceptions(
      fromRole.get(role) ?? [],
      rows.filter((row) => row.userId === id),
    ),
  }))
}

/** The name a role is remembered by: its own, or its key when the app translates it. */
export async function findRoleName(key: AppRoleKey): Promise<string | null> {
  if (isBuiltInRole(key)) return key
  const db = await loadDb()
  const [role] = await db
    .select({ name: roles.name })
    .from(roles)
    .where(eq(roles.key, key))
    .limit(1)
  return role?.name ?? null
}

/** Pass the transaction that makes the change, so that neither exists without the other. */
export async function recordChanges(tx: Pick<Tx, 'insert'>, changes: Change[]) {
  if (changes.length === 0) return
  const actor = await requireAuthUser()
  const changedBy = actor.email ?? actor.userId
  const rows = changes.map((change) => ({ ...change, id: crypto.randomUUID(), changedBy }))
  // One statement takes 65535 values at most, and a deleted role can have many people.
  for (let start = 0; start < rows.length; start += 1000) {
    await tx.insert(permissionChanges).values(rows.slice(start, start + 1000))
  }
}

/** Tells people that somebody gave them another role. `roleName` as `findRoleName` returns it. */
export async function notifyRoleChange(
  tx: Pick<Tx, 'insert'>,
  userIds: string[],
  roleName: string,
) {
  for (let start = 0; start < userIds.length; start += 1000) {
    await tx.insert(notifications).values(
      userIds.slice(start, start + 1000).map((userId) => ({
        id: crypto.randomUUID(),
        ownerUserId: userId,
        recipientUserId: userId,
        kind: 'role-changed',
        title: 'Your role has changed',
        body: roleName,
      })),
    )
  }
}

/** The rows that grants point at. Modules declare permissions in code, not in the database. */
export async function storePermissions(tx: Tx, ids: string[]) {
  if (ids.length === 0) return
  await tx
    .insert(permissions)
    .values(
      ids.map((id) => {
        const [resource, action] = id.split('.')
        return { id, resource, action }
      }),
    )
    .onConflictDoNothing()
}

/** Someone has to be left who can change permissions. */
export async function refuseToRemoveLastSuperAdmin() {
  const db = await loadDb()
  // ponytail: two demotions at the same instant could both pass; lock the rows if that matters.
  const found = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, 'super_admin'))
    .limit(2)
  if (found.length < 2) throw new Error('The last super admin cannot be removed')
}
