import { eq, inArray } from 'drizzle-orm'
import { requireAuthUser } from '@/shared/lib/auth/server'
import { loadDb } from '@/shared/lib/db/load'
import { users } from '@/shared/lib/db/schema'
import { isAdminRole, normalizeRoleKey, type AppRoleKey } from '../model/permissions'

export interface CurrentAppUser {
  id: string
  name: string
  email: string
  avatar: string | null
  authUserId: string | null
  roleKey: AppRoleKey
}

export async function getCurrentAppUser(): Promise<CurrentAppUser | null> {
  const authUser = await requireAuthUser()

  if (authUser.provider === 'bypass') {
    return {
      id: authUser.userId,
      name: authUser.name ?? 'Local Test User',
      email: authUser.email ?? 'local-test@example.com',
      avatar: null,
      authUserId: authUser.userId,
      roleKey: 'super_admin',
    }
  }

  const db = await loadDb()

  const findByAuthUserId = async () => {
    const [record] = await db
      .select()
      .from(users)
      .where(eq(users.authUserId, authUser.userId))
      .limit(1)
    return record ?? null
  }

  const findByEmail = async () => {
    if (!authUser.email) return null
    const [record] = await db.select().from(users).where(eq(users.email, authUser.email)).limit(1)
    return record ?? null
  }

  const record = (await findByAuthUserId()) ?? (await findByEmail())

  if (!record) return null

  return {
    id: record.id,
    name: record.name,
    email: record.email,
    avatar: record.avatar,
    authUserId: record.authUserId,
    // Prefer app users.role (source of truth); fall back to auth_users.role on the session.
    roleKey: normalizeRoleKey(record.role ?? authUser.role),
  }
}

export async function requireCurrentAppUser() {
  const appUser = await getCurrentAppUser()
  if (!appUser) throw new Error('Unauthorized')
  return appUser
}

/** Who the caller is according to the auth provider. */
export async function getSessionIdentity() {
  const user = await requireAuthUser()
  if (user.provider !== 'better-auth' && user.provider !== 'clerk') throw new Error('Forbidden')

  let email = user.email
  if (!email && user.provider === 'clerk') {
    const { clerkClient } = await import('@clerk/tanstack-react-start/server')
    const account = await clerkClient().users.getUser(user.userId)
    email = account.primaryEmailAddress?.emailAddress ?? null
  }

  return {
    provider: user.provider,
    providerUserId: user.userId,
    // A stand-in for accounts that have no address.
    email: email ?? `user-${user.userId}@example.com`,
  }
}

/** Admin by the role on the account. A name or an address never counts. */
export async function isCurrentUserAdmin() {
  const appUser = await getCurrentAppUser()
  return appUser !== null && isAdminRole(appUser.roleKey)
}

/** Every account with an admin role: who gets admin notifications. */
export async function listAdminUserIds() {
  const db = await loadDb()
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(inArray(users.role, ['admin', 'super_admin']))

  return rows.map((row) => row.id)
}
