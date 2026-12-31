import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { and, desc, eq, gt, ne } from 'drizzle-orm'
import { z } from 'zod'
import { isAllowed } from '@/shared/lib/auth/authorize'
import { requireAuthUser } from '@/shared/lib/auth/server'
import { loadDb } from '@/shared/lib/db/load'
import { authSessions, contactMessages, notifications } from '@/shared/lib/db/schema'
import { isE2E } from '@/shared/lib/env'
import { describeDevice } from '../model/device'
import { findRoleName } from './access.server'
import { requireCurrentAppUser } from './current-user.server'

/*
 * What a person sees about themselves. None of these takes a user: they are always about whoever
 * is signed in, so nobody can ask about someone else.
 */

export interface MySession {
  id: string
  device: string | null
  startedAt: string
  isCurrent: boolean
}

export interface MyAccount {
  name: string
  email: string
  roleKey: string
  roleName: string
  provider: string
  /** Null when another service keeps the sessions. */
  sessions: MySession[] | null
}

async function currentSessionId() {
  const { auth } = await import('@/shared/lib/auth/better-auth.server')
  return (await auth.api.getSession({ headers: getRequestHeaders() }))?.session.id
}

export const getMyAccountFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<MyAccount> => {
    const [me, { provider, userId }] = await Promise.all([
      requireCurrentAppUser(),
      requireAuthUser(),
    ])
    const account = { name: me.name, email: me.email, roleKey: me.roleKey }
    if (isE2E || provider !== 'better-auth') {
      const roleName = isE2E ? me.roleKey : ((await findRoleName(me.roleKey)) ?? me.roleKey)
      return { ...account, roleName, provider: provider ?? '', sessions: null }
    }

    const db = await loadDb()
    const [roleName, current, rows] = await Promise.all([
      findRoleName(me.roleKey),
      currentSessionId(),
      db
        .select({
          id: authSessions.id,
          userAgent: authSessions.userAgent,
          createdAt: authSessions.createdAt,
        })
        .from(authSessions)
        .where(and(eq(authSessions.userId, userId), gt(authSessions.expiresAt, new Date())))
        .orderBy(desc(authSessions.createdAt)),
    ])
    const sessions = rows.map((row) => ({
      id: row.id,
      device: describeDevice(row.userAgent),
      startedAt: row.createdAt.toISOString(),
      isCurrent: row.id === current,
    }))
    return {
      ...account,
      roleName: roleName ?? me.roleKey,
      provider,
      sessions: sessions.sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent)),
    }
  },
)

/** Signs the caller out elsewhere: of one session, or of all but the one that asks. */
export const closeMySessionsFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().min(1).optional() }))
  .handler(async ({ data: { id } }) => {
    const { provider, userId } = await requireAuthUser()
    const current = provider === 'better-auth' ? await currentSessionId() : undefined
    if (!current) throw new Error('Forbidden')
    const db = await loadDb()
    await db
      .delete(authSessions)
      .where(
        and(
          eq(authSessions.userId, userId),
          ne(authSessions.id, current),
          id === undefined ? undefined : eq(authSessions.id, id),
        ),
      )
  })

export interface MyNotice {
  id: string
  kind: string
  title: string
  body: string
  link: string | null
  isRead: boolean
  createdAt: string
}

const NOTICES = 20

export const getMyNoticesFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<MyNotice[]> => {
    const me = await requireCurrentAppUser()
    if (isE2E) return []
    const db = await loadDb()
    const rows = await db
      .select({ notice: notifications, messageStatus: contactMessages.status })
      .from(notifications)
      .leftJoin(contactMessages, eq(contactMessages.id, notifications.entityId))
      .where(
        and(
          eq(notifications.recipientUserId, me.id),
          // They quote the message, which whoever lost the permission may no longer read.
          (await isAllowed('contact_messages.read'))
            ? undefined
            : ne(notifications.kind, 'contact-message'),
        ),
      )
      .orderBy(desc(notifications.createdAt))
      .limit(NOTICES)
    return rows.map(({ notice, messageStatus }) => ({
      id: notice.id,
      kind: notice.kind,
      title: notice.title,
      body: notice.body,
      link: notice.link,
      // Someone dealt with the message, so there is nothing left to notice.
      isRead: notice.isRead || (messageStatus !== null && messageStatus !== 'new'),
      createdAt: notice.createdAt.toISOString(),
    }))
  },
)

export const readMyNoticesFn = createServerFn({ method: 'POST' }).handler(async () => {
  const me = await requireCurrentAppUser()
  const db = await loadDb()
  await db
    .update(notifications)
    .set({ isRead: true, readAt: new Date() })
    .where(and(eq(notifications.recipientUserId, me.id), eq(notifications.isRead, false)))
})
