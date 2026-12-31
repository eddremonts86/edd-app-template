import { createServerFn } from '@tanstack/react-start'
import { and, count, desc, eq, inArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import { hasDefaultPermission, permissionCatalogue } from '@/modules/core/permissions'
import { listPermissions, requirePermission, requireSuperAdmin } from '@/shared/lib/auth/authorize'
import { loadDb } from '@/shared/lib/db/load'
import {
  authUsers,
  permissionChanges,
  rolePermissions,
  roles,
  userPermissions,
  users,
} from '@/shared/lib/db/schema'
import { covers } from '../model/access'
import { BUILT_IN_ROLES, isBuiltInRole, normalizeRoleKey } from '../model/permissions'
import {
  findRoleName,
  getActor,
  notifyRoleChange,
  recordChanges,
  refuseToRemoveLastSuperAdmin,
  storePermissions,
} from './access.server'

const roleKey = z.string().regex(/^[a-z0-9_-]{1,64}$/)
const permissionId = z.string().refine((id) => permissionCatalogue.has(id), 'Unknown permission')
const roleName = z.string().trim().min(1).max(40)
const roleDescription = z.string().trim().max(120)

async function customRoles() {
  const db = await loadDb()
  return db.select().from(roles).orderBy(roles.createdAt)
}

/** Every role by name, for whoever sees people, and which of them the caller may hand out. */
export const getRolesFn = createServerFn({ method: 'GET' }).handler(async ({ context }) => {
  await requirePermission(context, 'users.read')
  const actor = await getActor()
  const all = [
    ...BUILT_IN_ROLES.map((key) => ({ key: key as string, name: null })),
    ...(await customRoles()).map(({ key, name }) => ({ key, name })),
  ]
  return Promise.all(
    all.map(async (role) => ({
      ...role,
      assignable: covers(actor, { role: role.key, permissions: await listPermissions(role.key) }),
    })),
  )
})

/** Everything the access page shows. */
export const getAccessFn = createServerFn({ method: 'GET' }).handler(async () => {
  await requireSuperAdmin()
  const db = await loadDb()
  const [custom, people, exceptions, changes] = await Promise.all([
    customRoles(),
    db.select({ role: users.role, total: count() }).from(users).groupBy(users.role),
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        roleKey: users.role,
        exceptions: count(),
      })
      .from(userPermissions)
      .innerJoin(users, eq(users.id, userPermissions.userId))
      .groupBy(users.id)
      .orderBy(users.name)
      .limit(100),
    db.select().from(permissionChanges).orderBy(desc(permissionChanges.changedAt)).limit(50),
  ])
  const totals = new Map(people.map((row) => [row.role, Number(row.total)]))
  const all = [
    ...BUILT_IN_ROLES.map((key) => ({ key: key as string, name: null, description: '' })),
    ...custom.map(({ key, name, description }) => ({ key, name, description })),
  ]

  return {
    roles: await Promise.all(
      all.map(async (role) => ({
        ...role,
        permissions: await listPermissions(role.key),
        people: totals.get(role.key) ?? 0,
      })),
    ),
    exceptions: exceptions.map((row) => ({ ...row, exceptions: Number(row.exceptions) })),
    changes: changes.map((change) => ({ ...change, changedAt: change.changedAt.toISOString() })),
  }
})

export const createRoleSchema = z.object({
  name: roleName,
  description: roleDescription.default(''),
  /** The new role starts with everything any of these can do. A copy: later changes do not follow. */
  from: z
    .array(roleKey)
    .max(50)
    // A copy of the role that can do everything would grant it all without saying so.
    .refine((keys) => !keys.includes('super_admin'), 'Unknown role'),
})

async function refuseTakenName(name: string, except?: string) {
  // The history tells the built-in ones by their key.
  if (isBuiltInRole(name.toLowerCase())) throw new Error('role_name_taken')
  const db = await loadDb()
  const [taken] = await db
    .select({ key: roles.key })
    .from(roles)
    .where(eq(sql`lower(${roles.name})`, name.toLowerCase()))
    .limit(1)
  if (taken && taken.key !== except) throw new Error('role_name_taken')
}

export const createRoleFn = createServerFn({ method: 'POST' })
  .validator(createRoleSchema)
  .handler(async ({ data }) => {
    await requireSuperAdmin()
    for (const key of data.from) {
      if (!(await findRoleName(key))) throw new Error('unknown_role')
    }
    await refuseTakenName(data.name)
    const granted = [...new Set((await Promise.all(data.from.map(listPermissions))).flat())]
    const key = `role-${crypto.randomUUID()}`

    const db = await loadDb()
    await db.transaction(async (tx) => {
      await tx.insert(roles).values({ key, name: data.name, description: data.description })
      await storePermissions(tx, granted)
      if (granted.length > 0) {
        await tx
          .insert(rolePermissions)
          .values(granted.map((id) => ({ role: key, permissionId: id, allowed: true })))
      }
      await recordChanges(tx, [{ action: 'role_created', role: key, roleName: data.name }])
    })
    return { key }
  })

export const saveRoleSchema = z.object({
  // Super admin always has everything, so there is nothing to save about it.
  key: roleKey.refine((key) => key !== 'super_admin', 'Unknown role'),
  /** Only for roles made in the app; the built-in ones are translated. */
  name: roleName.optional(),
  description: roleDescription.optional(),
  changes: z.array(z.object({ permission: permissionId, allowed: z.boolean() })),
})

export const saveRoleFn = createServerFn({ method: 'POST' })
  .validator(saveRoleSchema)
  .handler(async ({ data }) => {
    await requireSuperAdmin()
    const { key } = data
    const currentName = await findRoleName(key)
    if (!currentName) throw new Error('unknown_role')
    const custom = !isBuiltInRole(key)
    const name = (custom && data.name) || currentName
    if (name !== currentName) await refuseTakenName(name, key)

    const granted = await listPermissions(key)
    // What is already so is neither written nor recorded.
    const changes = data.changes.filter(
      ({ permission, allowed }) => granted.includes(permission) !== allowed,
    )

    const db = await loadDb()
    await db.transaction(async (tx) => {
      if (custom && (data.name !== undefined || data.description !== undefined)) {
        await tx
          .update(roles)
          .set({ name, description: data.description })
          .where(eq(roles.key, key))
      }
      await storePermissions(
        tx,
        changes.map(({ permission }) => permission),
      )
      for (const { permission, allowed } of changes) {
        // Back to the module's default: drop the row, so a later default still applies.
        if (allowed === hasDefaultPermission(key, permission)) {
          await tx
            .delete(rolePermissions)
            .where(and(eq(rolePermissions.role, key), eq(rolePermissions.permissionId, permission)))
          continue
        }
        await tx
          .insert(rolePermissions)
          .values({ role: key, permissionId: permission, allowed })
          .onConflictDoUpdate({
            target: [rolePermissions.role, rolePermissions.permissionId],
            set: { allowed },
          })
      }
      await recordChanges(tx, [
        ...(name === currentName
          ? []
          : [{ action: 'role_renamed', role: key, roleName: name, previousRole: currentName }]),
        ...changes.map(({ permission, allowed }) => ({
          role: key,
          roleName: name,
          permissionId: permission,
          allowed,
        })),
      ])
    })
    return { saved: changes.length }
  })

export const deleteRoleSchema = z.object({
  key: roleKey.refine((key) => !isBuiltInRole(key), 'Unknown role'),
  /** Where its people go. Never up to super admin in bulk. */
  moveTo: roleKey.refine((key) => key !== 'super_admin', 'Unknown role'),
})

export const deleteRoleFn = createServerFn({ method: 'POST' })
  .validator(deleteRoleSchema)
  .handler(async ({ data: { key, moveTo } }) => {
    await requireSuperAdmin()
    const [name, nextName] = await Promise.all([findRoleName(key), findRoleName(moveTo)])
    if (!name || !nextName || key === moveTo) throw new Error('unknown_role')

    const db = await loadDb()
    await db.transaction(async (tx) => {
      const moved = await tx
        .update(users)
        .set({ role: moveTo, updatedAt: new Date() })
        .where(eq(users.role, key))
        .returning({ id: users.id, name: users.name })
      await notifyRoleChange(
        tx,
        moved.map((person) => person.id),
        nextName,
      )
      await tx.update(authUsers).set({ role: moveTo }).where(eq(authUsers.role, key))
      await tx.delete(rolePermissions).where(eq(rolePermissions.role, key))
      await tx.delete(roles).where(eq(roles.key, key))
      await recordChanges(tx, [
        ...moved.map((person) => ({
          action: 'role_assigned',
          userName: person.name,
          role: moveTo,
          roleName: nextName,
          previousRole: name,
        })),
        { action: 'role_deleted', role: key, roleName: name },
      ])
    })
  })

export const getPersonAccessFn = createServerFn({ method: 'GET' })
  .validator(z.string())
  .handler(async ({ data: id }) => {
    await requireSuperAdmin()
    const db = await loadDb()
    const [person] = await db
      .select({ id: users.id, name: users.name, email: users.email, role: users.role })
      .from(users)
      .where(eq(users.id, id))
      .limit(1)
    if (!person) throw new Error('unknown_person')
    const rows = await db.select().from(userPermissions).where(eq(userPermissions.userId, id))
    return {
      id: person.id,
      name: person.name,
      email: person.email,
      roleKey: normalizeRoleKey(person.role),
      exceptions: Object.fromEntries(
        rows
          .filter(({ permissionId: stored }) => permissionCatalogue.has(stored))
          .map((row) => [row.permissionId, row.allowed]),
      ),
    }
  })

export const savePersonAccessSchema = z.object({
  id: z.string(),
  roleKey,
  /** All of them: one that is missing goes back to what the role says. */
  exceptions: z.record(permissionId, z.boolean()),
})

export const savePersonAccessFn = createServerFn({ method: 'POST' })
  .validator(savePersonAccessSchema)
  .handler(async ({ data }) => {
    await requireSuperAdmin()
    const db = await loadDb()
    const [person] = await db.select().from(users).where(eq(users.id, data.id)).limit(1)
    if (!person) throw new Error('unknown_person')
    const [name, previousName] = await Promise.all([
      findRoleName(data.roleKey),
      findRoleName(person.role),
    ])
    if (!name) throw new Error('unknown_role')
    if (person.role === 'super_admin' && data.roleKey !== 'super_admin') {
      await refuseToRemoveLastSuperAdmin()
    }

    // Nothing can be added to a super admin or taken away.
    const wanted = new Map(Object.entries(data.roleKey === 'super_admin' ? {} : data.exceptions))
    const rows = await db.select().from(userPermissions).where(eq(userPermissions.userId, data.id))
    const stored = new Map(rows.map((row) => [row.permissionId, row.allowed]))
    const removed = [...stored.keys()].filter((id) => !wanted.has(id))
    const set = [...wanted].filter(([id, allowed]) => stored.get(id) !== allowed)

    await db.transaction(async (tx) => {
      if (person.role !== data.roleKey) {
        await tx
          .update(users)
          .set({ role: data.roleKey, updatedAt: new Date() })
          .where(eq(users.id, data.id))
        await notifyRoleChange(tx, [data.id], name)
        if (person.authUserId && person.provider === 'better-auth') {
          await tx
            .update(authUsers)
            .set({ role: data.roleKey })
            .where(eq(authUsers.id, person.authUserId))
        }
      }
      if (removed.length > 0) {
        await tx
          .delete(userPermissions)
          .where(
            and(
              eq(userPermissions.userId, data.id),
              inArray(userPermissions.permissionId, removed),
            ),
          )
      }
      await storePermissions(
        tx,
        set.map(([id]) => id),
      )
      for (const [id, allowed] of set) {
        await tx
          .insert(userPermissions)
          .values({ userId: data.id, permissionId: id, allowed })
          .onConflictDoUpdate({
            target: [userPermissions.userId, userPermissions.permissionId],
            set: { allowed },
          })
      }
      await recordChanges(tx, [
        ...(person.role === data.roleKey
          ? []
          : [
              {
                action: 'role_assigned',
                userName: person.name,
                role: data.roleKey,
                roleName: name,
                previousRole: previousName ?? person.role,
              },
            ]),
        ...set.map(([id, allowed]) => ({ userName: person.name, permissionId: id, allowed })),
        // No answer of its own any more: the role decides again.
        ...removed.map((id) => ({ userName: person.name, permissionId: id, allowed: null })),
      ])
    })
  })
