import { createServerFn } from '@tanstack/react-start'
import { hashPassword } from 'better-auth/crypto'
import { and, eq, or } from 'drizzle-orm'
import { z } from 'zod'
import {
  listPermissions,
  listUserPermissions,
  requirePermission,
} from '@/shared/lib/auth/authorize'
import { requireAuthUser } from '@/shared/lib/auth/server'
import { loadDb } from '@/shared/lib/db/load'
import {
  authAccounts,
  authSessions,
  authUsers,
  userPermissions,
  users,
} from '@/shared/lib/db/schema'
import { cappedCount, keyset, rethrowTimeout, searchCondition } from '@/shared/lib/db/table-query'
import { tableQuerySchema } from '@/shared/lib/table/query'
import { type Access, covers, outranks } from '../model/access'
import { normalizeRoleKey, type AppRoleKey } from '../model/permissions'
import type { User as UserType } from '../model/types'
import {
  accessOf,
  accessOfAll,
  findRoleName,
  getActor,
  notifyRoleChange,
  recordChanges,
  refuseToRemoveLastSuperAdmin,
} from './access.server'
import { getSessionIdentity } from './current-user.server'

type UserProvider = NonNullable<UserType['provider']>
const toProvider = (value: string | null | undefined): UserProvider =>
  (value as UserProvider) ?? 'local'

function forbidden(message = 'Forbidden'): never {
  throw new Error(message)
}

/** Nobody hands out more than they hold themselves. Returns the name for the history. */
async function requireAssignable(actor: Access, role: AppRoleKey): Promise<string> {
  const name = await findRoleName(role)
  if (!name) forbidden('Unknown role')
  const permissions = role === 'super_admin' ? [] : await listPermissions(role)
  if (!covers(actor, { role, permissions })) {
    forbidden('Insufficient privileges to assign this role')
  }
  return name
}

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

export const userSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  avatar: z.string().url().nullable().optional(),
  roleKey: z.string().min(1).max(64).optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .optional()
    .or(z.literal('').transform(() => undefined)),
})

export type UserInput = z.infer<typeof userSchema>

async function setUserRole(
  appUserId: string,
  authUserId: string | null,
  provider: string | null | undefined,
  roleKey: AppRoleKey | undefined,
) {
  if (!roleKey) return

  const db = await loadDb()
  const role = roleKey
  const now = new Date()

  // Always persist on the app users table — this is the source of truth.
  await db.update(users).set({ role, updatedAt: now }).where(eq(users.id, appUserId))

  // Mirror to auth_users.role only when the user is owned by Better Auth.
  // Clerk users live exclusively in Clerk + the app `users` table.
  if (authUserId && provider === 'better-auth') {
    await db.update(authUsers).set({ role, updatedAt: now }).where(eq(authUsers.id, authUserId))
  }
}

export interface UserListResponse {
  data: Array<UserType & { _sort: Record<string, string> }>
  /** Only with `withTotal`, and never above `COUNT_CAP + 1`. */
  totalCount: number
}

export const userListSchema = tableQuerySchema.extend({
  sort: z.enum(['name', 'roleKey', 'provider', 'createdAt']).default('createdAt'),
  filters: z
    .object({
      roleKey: z.string().min(1).max(64).optional(),
      provider: z.enum(['local', 'clerk', 'better-auth']).optional(),
    })
    .default({}),
  // Higher than a table page: `useUsers` loads the directory for lookups.
  limit: z.number().int().min(0).max(1000).default(30),
})

export type UserListInput = z.input<typeof userListSchema>

// ---------------------------------------------------------------------------
// Get Users (paginated)
// ---------------------------------------------------------------------------

export type UserListQuery = z.output<typeof userListSchema>

/** One page of the directory. Permission is the caller's business. */
export async function listUsers(query: UserListQuery): Promise<UserListResponse> {
  const db = await loadDb()
  const { limit, after, search, filters, sort, direction, withTotal } = query

  const keys = {
    name: keyset(users.name, users.id),
    roleKey: keyset(users.role, users.id),
    provider: keyset(users.provider, users.id),
    createdAt: keyset(users.createdAt, users.id, 'time'),
  }

  const conditions = []
  if (search?.trim()) {
    conditions.push(searchCondition([users.name, users.email], search.trim(), query.match))
  }
  if (filters.roleKey) conditions.push(eq(users.role, filters.roleKey))
  if (filters.provider) conditions.push(eq(users.provider, filters.provider))

  const [rows, totalCount] = await Promise.all([
    limit
      ? db
          .select({
            user: users,
            _sort: {
              name: keys.name.key,
              roleKey: keys.roleKey.key,
              provider: keys.provider.key,
              createdAt: keys.createdAt.key,
            },
          })
          .from(users)
          .where(and(...conditions, keys[sort].after(after, direction)))
          .orderBy(
            ...keys[sort].orderBy(direction, query.match === 'exact' && Boolean(search?.trim())),
          )
          .limit(limit)
      : [],
    withTotal ? cappedCount(db, users, and(...conditions)) : 0,
  ]).catch(rethrowTimeout)

  const mapped = rows.map(({ user, _sort }) => ({
    _sort,
    id: user.id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    authUserId: user.authUserId,
    provider: toProvider(user.provider),
    roleKey: normalizeRoleKey(user.role),
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  }))

  return { data: mapped, totalCount }
}

export const getUsersFn = createServerFn({ method: 'GET' })
  .validator(userListSchema)
  .handler(async ({ data, context }): Promise<UserListResponse> => {
    await requirePermission(context, 'users.read')
    const [page, actor] = await Promise.all([listUsers(data), getActor()])
    // A super admin can change everyone.
    const people = actor.role === 'super_admin' ? null : await accessOfAll(page.data)
    return {
      ...page,
      data: page.data.map((user, index) => {
        const target = people?.[index]
        return {
          ...user,
          mayEdit: !target || covers(actor, target),
          maySetSignIn: !target || outranks(actor, target),
        }
      }),
    }
  })

// ---------------------------------------------------------------------------
// Get User By ID
// ---------------------------------------------------------------------------

export const getUserByIdFn = createServerFn({ method: 'GET' })
  .validator(z.string())
  .handler(async ({ data: id, context }): Promise<UserType | null> => {
    await requirePermission(context, 'users.read')
    const db = await loadDb()
    const [result] = await db.select({ user: users }).from(users).where(eq(users.id, id)).limit(1)
    if (!result) return null
    return {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
      avatar: result.user.avatar,
      authUserId: result.user.authUserId,
      provider: toProvider(result.user.provider),
      roleKey: normalizeRoleKey(result.user.role),
      createdAt: result.user.createdAt.toISOString(),
      updatedAt: result.user.updatedAt.toISOString(),
    }
  })

// ---------------------------------------------------------------------------
// Create User
// ---------------------------------------------------------------------------

export const createUserFn = createServerFn({ method: 'POST' })
  .validator(userSchema)
  .handler(async ({ data: input, context }): Promise<UserType> => {
    await requirePermission(context, 'users.create')
    const role = input.roleKey ?? 'user'
    let roleName: string | undefined
    if (role !== 'user') {
      await requirePermission(context, 'users.assign_role')
      roleName = await requireAssignable(await getActor(), role)
    }

    const db = await loadDb()
    const now = new Date()

    const [existingProfile] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, input.email))
      .limit(1)
    if (existingProfile) throw new Error('An account with this email already exists')

    // Provision a Better Auth identity when a password is supplied so the
    // user can actually log in. Otherwise create a profile-only ("local") row.
    let authUserId: string | null = null
    let provider: UserProvider = 'local'
    let hashed: string | null = null

    if (input.password) {
      // Ensure no Better Auth account already exists with this email.
      const [existingAuth] = await db
        .select({ id: authUsers.id })
        .from(authUsers)
        .where(eq(authUsers.email, input.email))
        .limit(1)
      if (existingAuth) {
        throw new Error('An account with this email already exists')
      }

      authUserId = crypto.randomUUID()
      provider = 'better-auth'
      hashed = await hashPassword(input.password)
    }

    // All or nothing: a login left behind without its profile could claim another one later.
    const u = await db.transaction(async (tx) => {
      if (authUserId && hashed) {
        await tx.insert(authUsers).values({
          id: authUserId,
          name: input.name,
          email: input.email,
          emailVerified: true,
          image: input.avatar ?? null,
          role,
          createdAt: now,
          updatedAt: now,
        })

        await tx.insert(authAccounts).values({
          id: crypto.randomUUID(),
          userId: authUserId,
          // Better Auth finds a password by the user id.
          accountId: authUserId,
          providerId: 'credential',
          password: hashed,
          createdAt: now,
          updatedAt: now,
        })
      }

      const [created] = await tx
        .insert(users)
        .values({
          id: crypto.randomUUID(),
          name: input.name,
          email: input.email,
          avatar: input.avatar ?? null,
          role,
          provider,
          authUserId,
        })
        .returning()

      if (roleName) {
        await recordChanges(tx, [
          { action: 'role_assigned', userName: input.name, role, roleName, previousRole: 'user' },
        ])
      }
      return created
    })

    return {
      id: u.id,
      name: u.name,
      email: u.email,
      avatar: u.avatar,
      authUserId: u.authUserId,
      provider: toProvider(u.provider),
      roleKey: normalizeRoleKey(u.role),
      createdAt: u.createdAt.toISOString(),
      updatedAt: u.updatedAt.toISOString(),
    }
  })

// ---------------------------------------------------------------------------
// Update User
// ---------------------------------------------------------------------------

export const updateUserFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string(), data: userSchema.partial() }))
  .handler(async ({ data: { id, data: updates }, context }): Promise<UserType> => {
    await requirePermission(context, 'users.update')
    const actor = await getActor()

    const db = await loadDb()

    // Every change is checked against the target: a password or email is enough to take it over.
    const [targetRow] = await db
      .select({ role: users.role, email: users.email, authUserId: users.authUserId })
      .from(users)
      .where(eq(users.id, id))
      .limit(1)
    if (!targetRow) forbidden('Target user not found')
    const targetRole = normalizeRoleKey(targetRow.role)
    const target = await accessOf(id, targetRole)
    if (!covers(actor, target)) {
      forbidden('Insufficient privileges to change this user')
    }
    let nextRoleName: string | undefined
    if (updates.roleKey !== undefined && updates.roleKey !== targetRole) {
      await requirePermission(context, 'users.assign_role')
      nextRoleName = await requireAssignable(actor, updates.roleKey)
    }

    // A password or an address is enough to take an account over.
    const emailChanges = updates.email !== undefined && updates.email !== targetRow.email
    const isSelf = targetRow.authUserId === (await requireAuthUser()).userId
    if (updates.password || emailChanges) {
      await requirePermission(context, 'users.set_credentials')
      if (!isSelf && !outranks(actor, target)) {
        forbidden('Insufficient privileges to change how this user signs in')
      }
    }
    if (targetRole === 'super_admin' && updates.roleKey && updates.roleKey !== 'super_admin') {
      await refuseToRemoveLastSuperAdmin()
    }

    const patch: Record<string, unknown> = {}
    if (updates.name !== undefined) patch.name = updates.name
    if (updates.email !== undefined) patch.email = updates.email
    if (updates.avatar !== undefined) patch.avatar = updates.avatar
    if (updates.roleKey !== undefined) patch.role = updates.roleKey
    patch.updatedAt = new Date()

    const [u] = await db.update(users).set(patch).where(eq(users.id, id)).returning()

    await setUserRole(u.id, u.authUserId, u.provider, updates.roleKey)
    if (nextRoleName) {
      // Nothing can be added to a super admin, and nothing should be waiting if they stop being one.
      if (updates.roleKey === 'super_admin') {
        await db.delete(userPermissions).where(eq(userPermissions.userId, id))
      }
      await recordChanges(db, [
        {
          action: 'role_assigned',
          userName: u.name,
          role: updates.roleKey,
          roleName: nextRoleName,
          previousRole: (await findRoleName(targetRole)) ?? targetRole,
        },
      ])
      await notifyRoleChange(db, [id], nextRoleName)
    }

    // Mirror name/email/avatar to Better Auth so login + identity stay consistent.
    if (u.authUserId && u.provider === 'better-auth') {
      const authPatch: Record<string, unknown> = { updatedAt: new Date() }
      if (updates.name !== undefined) authPatch.name = updates.name
      if (updates.email !== undefined) authPatch.email = updates.email
      if (updates.avatar !== undefined) authPatch.image = updates.avatar
      if (Object.keys(authPatch).length > 1) {
        await db.update(authUsers).set(authPatch).where(eq(authUsers.id, u.authUserId))
      }

      // Update password if requested.
      if (updates.password) {
        const hashed = await hashPassword(updates.password)
        await db
          .update(authAccounts)
          // Also repairs accounts that were stored under the address.
          .set({ accountId: u.authUserId, password: hashed, updatedAt: new Date() })
          .where(
            and(eq(authAccounts.userId, u.authUserId), eq(authAccounts.providerId, 'credential')),
          )
      }

      // Whoever was signed in with the old password or address has to sign in again.
      if (!isSelf && (updates.password || emailChanges)) {
        await db.delete(authSessions).where(eq(authSessions.userId, u.authUserId))
      }
    } else if (updates.password) {
      // Editing a local/Clerk user but a password was supplied — surface clearly.
      throw new Error('Cannot set a password on a user that has no Better Auth account')
    }

    return {
      id: u.id,
      name: u.name,
      email: u.email,
      avatar: u.avatar,
      authUserId: u.authUserId,
      provider: toProvider(u.provider),
      roleKey: normalizeRoleKey(u.role),
      createdAt: u.createdAt.toISOString(),
      updatedAt: u.updatedAt.toISOString(),
    }
  })

// ---------------------------------------------------------------------------
// Delete User
// ---------------------------------------------------------------------------

export const deleteUserFn = createServerFn({ method: 'POST' })
  .validator(z.string())
  .handler(async ({ data: id, context }): Promise<{ success: true }> => {
    await requirePermission(context, 'users.delete')
    const actor = await getActor()

    const db = await loadDb()

    const [targetRow] = await db
      .select({ role: users.role, email: users.email, authUserId: users.authUserId })
      .from(users)
      .where(eq(users.id, id))
      .limit(1)
    if (targetRow) {
      const targetRole = normalizeRoleKey(targetRow.role)
      if (!covers(actor, await accessOf(id, targetRole))) {
        forbidden('Insufficient privileges to delete this user')
      }
      if (targetRole === 'super_admin') await refuseToRemoveLastSuperAdmin()
    }

    await db.transaction(async (tx) => {
      if (targetRow) {
        // Sessions and passwords go with the login (cascade), so access ends here.
        const byEmail = eq(authUsers.email, targetRow.email)
        await tx
          .delete(authUsers)
          .where(
            targetRow.authUserId ? or(eq(authUsers.id, targetRow.authUserId), byEmail) : byEmail,
          )
      }
      await tx.delete(users).where(eq(users.id, id))
    })
    return { success: true }
  })

// ---------------------------------------------------------------------------
// Sync Authenticated User (find-or-create on login)
// ---------------------------------------------------------------------------

async function findOrCreateProfile(data: {
  name: string
  avatar?: string | null
  email: string
  emailVerified: boolean
  provider: UserProvider
  providerUserId: string
}): Promise<UserType> {
  const db = await loadDb()

  // Try to find existing user by authUserId
  const [byAuth] = await db
    .select()
    .from(users)
    .where(eq(users.authUserId, data.providerUserId))
    .limit(1)

  if (byAuth) {
    // Ensure provider is in sync (e.g. existing seed row)
    if (byAuth.provider !== data.provider) {
      await db.update(users).set({ provider: data.provider }).where(eq(users.id, byAuth.id))
    }
    return {
      id: byAuth.id,
      name: byAuth.name,
      email: byAuth.email,
      avatar: byAuth.avatar,
      authUserId: byAuth.authUserId,
      provider: toProvider(byAuth.provider),
      roleKey: normalizeRoleKey(byAuth.role),
      createdAt: byAuth.createdAt.toISOString(),
      updatedAt: byAuth.updatedAt.toISOString(),
    }
  }

  if (data.email) {
    const [byEmail] = await db.select().from(users).where(eq(users.email, data.email)).limit(1)

    if (byEmail) {
      // Without proof that the address is yours, only a plain profile nobody has signed in
      // to can be taken: it holds nothing a new sign-up would not get anyway.
      const [exception] = await db
        .select({ allowed: userPermissions.allowed })
        .from(userPermissions)
        .where(eq(userPermissions.userId, byEmail.id))
        .limit(1)
      const unused = byEmail.authUserId === null && byEmail.role === 'user' && !exception
      if (!data.emailVerified && !unused) {
        forbidden('Confirm your email address to use this account')
      }

      // Link this auth identity (provider + providerUserId) to the existing profile.
      await db
        .update(users)
        .set({ authUserId: data.providerUserId, provider: data.provider })
        .where(eq(users.id, byEmail.id))
      return {
        id: byEmail.id,
        name: byEmail.name,
        email: byEmail.email,
        avatar: byEmail.avatar,
        authUserId: data.providerUserId,
        provider: data.provider,
        roleKey: normalizeRoleKey(byEmail.role),
        createdAt: byEmail.createdAt.toISOString(),
        updatedAt: byEmail.updatedAt.toISOString(),
      }
    }
  }

  // Create new user profile
  const [u] = await db
    .insert(users)
    .values({
      id: crypto.randomUUID(),
      name: data.name,
      email: data.email,
      avatar: data.avatar ?? null,
      authUserId: data.providerUserId,
      provider: data.provider,
    })
    .returning()

  return {
    id: u.id,
    name: u.name,
    email: u.email,
    avatar: u.avatar,
    authUserId: u.authUserId,
    provider: toProvider(u.provider),
    roleKey: normalizeRoleKey(u.role),
    createdAt: u.createdAt.toISOString(),
    updatedAt: u.updatedAt.toISOString(),
  }
}

/** The signed-in profile, with what it may do. */
export const syncAuthenticatedUserFn = createServerFn({ method: 'POST' })
  .validator(z.object({ name: z.string(), avatar: z.string().nullable().optional() }))
  .handler(async ({ data }): Promise<UserType> => {
    const user = await findOrCreateProfile({ ...data, ...(await getSessionIdentity()) })
    return { ...user, permissions: await listUserPermissions(user.id, user.roleKey ?? 'user') }
  })
