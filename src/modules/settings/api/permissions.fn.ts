import { createServerFn } from '@tanstack/react-start'
import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { hasDefaultPermission, permissionCatalogue } from '@/modules/core/permissions'
import { listPermissions, requireSuperAdmin } from '@/shared/lib/auth/authorize'
import { requireAuthUser } from '@/shared/lib/auth/server'
import { loadDb } from '@/shared/lib/db/load'
import { permissionChanges, permissions, rolePermissions } from '@/shared/lib/db/schema'

/** Super admin always has everything, so only these two can be switched. */
export const EDITABLE_ROLES = ['admin', 'user'] as const
export type EditableRole = (typeof EDITABLE_ROLES)[number]

export const permissionChangesSchema = z
  .array(
    z.object({
      role: z.enum(EDITABLE_ROLES),
      permission: z.string().refine((id) => permissionCatalogue.has(id), 'Unknown permission'),
      allowed: z.boolean(),
    }),
  )
  .min(1)

export type PermissionChange = z.infer<typeof permissionChangesSchema>[number]

export const getPermissionsFn = createServerFn({ method: 'GET' }).handler(async () => {
  await requireSuperAdmin()
  const [admin, user] = await Promise.all([listPermissions('admin'), listPermissions('user')])
  const db = await loadDb()
  const changes = await db
    .select()
    .from(permissionChanges)
    .orderBy(desc(permissionChanges.changedAt))
    .limit(20)

  return {
    granted: { admin, user },
    changes: changes.map((change) => ({ ...change, changedAt: change.changedAt.toISOString() })),
  }
})

export const savePermissionsFn = createServerFn({ method: 'POST' })
  .validator(permissionChangesSchema)
  .handler(async ({ data }) => {
    await requireSuperAdmin()
    const actor = await requireAuthUser()
    const granted = {
      admin: await listPermissions('admin'),
      user: await listPermissions('user'),
    }
    // What is already so is neither written nor recorded.
    const changes = data.filter(
      ({ role, permission, allowed }) => granted[role].includes(permission) !== allowed,
    )
    if (changes.length === 0) return { saved: 0 }

    const db = await loadDb()
    await db.transaction(async (tx) => {
      for (const { role, permission, allowed } of changes) {
        // Back to the module's default: drop the row, so a later default still applies.
        if (allowed === hasDefaultPermission(role, permission)) {
          await tx
            .delete(rolePermissions)
            .where(
              and(eq(rolePermissions.role, role), eq(rolePermissions.permissionId, permission)),
            )
          continue
        }
        const [resource, action] = permission.split('.')
        await tx
          .insert(permissions)
          .values({ id: permission, resource, action })
          .onConflictDoNothing()
        await tx
          .insert(rolePermissions)
          .values({ role, permissionId: permission, allowed })
          .onConflictDoUpdate({
            target: [rolePermissions.role, rolePermissions.permissionId],
            set: { allowed },
          })
      }
      await tx.insert(permissionChanges).values(
        changes.map(({ role, permission, allowed }) => ({
          id: crypto.randomUUID(),
          role,
          permissionId: permission,
          allowed,
          changedBy: actor.email ?? actor.userId,
        })),
      )
    })

    return { saved: changes.length }
  })
