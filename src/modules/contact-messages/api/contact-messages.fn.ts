import { createServerFn } from '@tanstack/react-start'
import { and, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm'
import { z } from 'zod'
import { requireCurrentAppUser } from '@/modules/users/api/current-user.server'
import { requirePermission } from '@/shared/lib/auth/authorize'
import { requireAuthUser } from '@/shared/lib/auth/server'
import { loadDb } from '@/shared/lib/db/load'
import { authUsers, contactMessages, notifications, users } from '@/shared/lib/db/schema'
import { cappedCount, keyset, rethrowTimeout, searchCondition } from '@/shared/lib/db/table-query'
import { tableQuerySchema } from '@/shared/lib/table/query'
import type { ContactMessagesListResponse, ContactNotification } from '../model/types'

const ADMIN_FALLBACK_IDENTIFIERS = ['edd_remonts', 'edd_admin']
const NOTIFICATION_PREVIEW_MAX_LENGTH = 180

type ILikeLeftOperand = Parameters<typeof ilike>[0]

const buildIdentifierFilters = (column: ILikeLeftOperand) =>
  ADMIN_FALLBACK_IDENTIFIERS.map((identifier) => ilike(column, `%${identifier}%`))

const buildNotificationBody = (
  email: string,
  projectType: string,
  message: string | null,
): string => {
  const preview = message?.split(/\s+/).join(' ').trim() ?? ''
  if (preview.length > 0) {
    const trimmed =
      preview.length > NOTIFICATION_PREVIEW_MAX_LENGTH
        ? `${preview.slice(0, NOTIFICATION_PREVIEW_MAX_LENGTH)}...`
        : preview
    return `${trimmed} · ${email}`
  }

  return `${email} · ${projectType}`
}

export const contactMessageInputSchema = z.object({
  email: z.email(),
  projectType: z.enum(['saas', 'landing', 'webapp']),
  message: z.string().trim().max(3000).optional(),
})

export type ContactMessageInput = z.infer<typeof contactMessageInputSchema>

function isAdminUser(user: Awaited<ReturnType<typeof requireAuthUser>>): boolean {
  if (user.provider === 'bypass') return true
  if (user.role === 'admin') return true

  const identifier = `${user.email ?? ''} ${user.name ?? ''}`.toLowerCase()
  return ADMIN_FALLBACK_IDENTIFIERS.some((candidate) => identifier.includes(candidate))
}

async function resolveAdminRecipientUserIds() {
  const db = await loadDb()

  const rows = await db
    .select({ id: users.id })
    .from(users)
    .leftJoin(authUsers, eq(users.authUserId, authUsers.id))
    .where(
      or(
        eq(authUsers.role, 'admin'),
        ...buildIdentifierFilters(users.email),
        ...buildIdentifierFilters(users.name),
        ...buildIdentifierFilters(authUsers.email),
        ...buildIdentifierFilters(authUsers.name),
      ),
    )

  return [...new Set(rows.map((row) => row.id))]
}

export const createContactMessageFn = createServerFn({ method: 'POST' })
  .validator(contactMessageInputSchema)
  .handler(async ({ data }) => {
    const db = await loadDb()
    const now = new Date()

    const [created] = await db
      .insert(contactMessages)
      .values({
        id: crypto.randomUUID(),
        ownerUserId: null,
        email: data.email,
        projectType: data.projectType,
        message: data.message?.trim() || null,
        status: 'new',
        createdAt: now,
        updatedAt: now,
      })
      .returning()

    const adminRecipientIds = await resolveAdminRecipientUserIds()

    if (adminRecipientIds.length > 0) {
      await db.insert(notifications).values(
        adminRecipientIds.map((recipientUserId) => ({
          id: crypto.randomUUID(),
          ownerUserId: recipientUserId,
          recipientUserId,
          kind: 'contact-message',
          title: 'New contact brief',
          body: buildNotificationBody(created.email, created.projectType, created.message),
          entityType: 'contact-message',
          entityId: created.id,
          link: '/dashboard/contact-messages',
          isRead: false,
          createdAt: now,
          readAt: null,
        })),
      )
    } else {
      await db.insert(notifications).values({
        id: crypto.randomUUID(),
        ownerUserId: null,
        recipientUserId: null,
        kind: 'contact-message',
        title: 'New contact brief',
        body: buildNotificationBody(created.email, created.projectType, created.message),
        entityType: 'contact-message',
        entityId: created.id,
        link: '/dashboard/contact-messages',
        isRead: false,
        createdAt: now,
        readAt: null,
      })
    }

    return {
      id: created.id,
      email: created.email,
      projectType: created.projectType,
      message: created.message,
      status: created.status,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    }
  })

export const contactMessageListSchema = tableQuerySchema.extend({
  sort: z.enum(['email', 'projectType', 'status', 'createdAt']).default('createdAt'),
  filters: z
    .object({
      status: z.enum(['new', 'read']).optional(),
      projectType: contactMessageInputSchema.shape.projectType.optional(),
    })
    .default({}),
})

export type ContactMessageListInput = z.input<typeof contactMessageListSchema>
export type ContactMessageListQuery = z.output<typeof contactMessageListSchema>

/** One page of the inbox. Permission is the caller's business. */
export async function listContactMessages(
  query: ContactMessageListQuery,
): Promise<ContactMessagesListResponse> {
  const db = await loadDb()
  const { search, filters, sort, direction, after, limit, withTotal } = query

  const keys = {
    email: keyset(contactMessages.email, contactMessages.id),
    projectType: keyset(contactMessages.projectType, contactMessages.id),
    status: keyset(contactMessages.status, contactMessages.id),
    createdAt: keyset(contactMessages.createdAt, contactMessages.id, 'time'),
  }

  const conditions = []
  if (search?.trim()) {
    conditions.push(
      searchCondition([contactMessages.email, contactMessages.message], search.trim(), query.match),
    )
  }
  if (filters.status) conditions.push(eq(contactMessages.status, filters.status))
  if (filters.projectType) {
    conditions.push(eq(contactMessages.projectType, filters.projectType))
  }

  const [rows, totalCount, unreadCount] = await Promise.all([
    limit
      ? db
          .select({
            message: contactMessages,
            _sort: {
              email: keys.email.key,
              projectType: keys.projectType.key,
              status: keys.status.key,
              createdAt: keys.createdAt.key,
            },
          })
          .from(contactMessages)
          .where(and(...conditions, keys[sort].after(after, direction)))
          .orderBy(
            ...keys[sort].orderBy(direction, query.match === 'exact' && Boolean(search?.trim())),
          )
          .limit(limit)
      : [],
    withTotal ? cappedCount(db, contactMessages, and(...conditions)) : 0,
    withTotal ? cappedCount(db, contactMessages, eq(contactMessages.status, 'new')) : 0,
  ]).catch(rethrowTimeout)

  return {
    data: rows.map(({ message: row, _sort }) => ({
      _sort,
      id: row.id,
      email: row.email,
      projectType: row.projectType,
      message: row.message,
      status: row.status as 'new' | 'read',
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    totalCount,
    unreadCount,
  }
}

export const getContactMessagesFn = createServerFn({ method: 'GET' })
  .validator(contactMessageListSchema)
  .handler(async ({ data, context }): Promise<ContactMessagesListResponse> => {
    await requirePermission(context, 'contact_messages.read')
    return listContactMessages(data)
  })

export const markContactMessageReadFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string(), read: z.boolean().default(true) }))
  .handler(async ({ data, context }) => {
    await requirePermission(context, 'contact_messages.update')
    const db = await loadDb()

    const [updated] = await db
      .update(contactMessages)
      .set({
        status: data.read ? 'read' : 'new',
        updatedAt: new Date(),
      })
      .where(eq(contactMessages.id, data.id))
      .returning()

    return {
      id: updated.id,
      status: updated.status,
      updatedAt: updated.updatedAt.toISOString(),
    }
  })

export const getInboxNotificationsFn = createServerFn({ method: 'GET' })
  .validator(z.object({ limit: z.number().default(8) }))
  .handler(
    async ({ data, context }): Promise<{ items: ContactNotification[]; unreadCount: number }> => {
      await requirePermission(context, 'contact_messages.read')
      const authUser = await requireAuthUser()
      const canSeeGlobalNotifications = isAdminUser(authUser)
      const db = await loadDb()
      const limit = Math.max(1, Math.min(data.limit, 25))

      if (canSeeGlobalNotifications) {
        const [rows, unreadCount] = await Promise.all([
          db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(limit),
          cappedCount(db, contactMessages, eq(contactMessages.status, 'new')),
        ])

        return {
          items: rows.map((row) => ({
            id: `contact:${row.id}`,
            title: 'New contact brief',
            body: buildNotificationBody(row.email, row.projectType, row.message),
            link: '/dashboard/contact-messages',
            entityId: row.id,
            isRead: row.status === 'read',
            createdAt: row.createdAt.toISOString(),
          })),
          unreadCount,
        }
      }

      const appUser = await requireCurrentAppUser()

      const visibilityWhere = canSeeGlobalNotifications
        ? or(eq(notifications.recipientUserId, appUser.id), isNull(notifications.recipientUserId))
        : eq(notifications.recipientUserId, appUser.id)

      const unreadWhere = canSeeGlobalNotifications
        ? and(
            or(
              eq(notifications.recipientUserId, appUser.id),
              isNull(notifications.recipientUserId),
            ),
            eq(notifications.isRead, false),
          )
        : and(eq(notifications.recipientUserId, appUser.id), eq(notifications.isRead, false))

      const [rows, unreadCount] = await Promise.all([
        db
          .select()
          .from(notifications)
          .where(visibilityWhere)
          .orderBy(desc(notifications.createdAt))
          .limit(limit),
        cappedCount(db, notifications, unreadWhere),
      ])

      return {
        items: rows.map((row) => ({
          id: row.id,
          title: row.title,
          body: row.body,
          link: row.link,
          entityId: row.entityId,
          isRead: row.isRead,
          createdAt: row.createdAt.toISOString(),
        })),
        unreadCount,
      }
    },
  )

export const markNotificationsReadFn = createServerFn({ method: 'POST' })
  .validator(z.object({ ids: z.array(z.string()).min(1) }))
  .handler(async ({ data, context }) => {
    await requirePermission(context, 'contact_messages.read')
    const appUser = await requireCurrentAppUser()
    const authUser = await requireAuthUser()
    const canSeeGlobalNotifications = isAdminUser(authUser)
    const db = await loadDb()

    const updateWhere = canSeeGlobalNotifications
      ? and(
          inArray(notifications.id, data.ids),
          or(eq(notifications.recipientUserId, appUser.id), isNull(notifications.recipientUserId)),
          eq(notifications.isRead, false),
        )
      : and(
          eq(notifications.recipientUserId, appUser.id),
          inArray(notifications.id, data.ids),
          eq(notifications.isRead, false),
        )

    await db.update(notifications).set({ isRead: true, readAt: new Date() }).where(updateWhere)

    return { success: true }
  })
