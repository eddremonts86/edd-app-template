import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { and, desc, eq, inArray, isNull, ne, or } from 'drizzle-orm'
import { z } from 'zod'
import { requireCurrentAppUser } from '@/modules/users/api/current-user.server'
import {
  isAllowed,
  listUserIdsWithPermission,
  requirePermission,
} from '@/shared/lib/auth/authorize'
import { loadDb } from '@/shared/lib/db/load'
import { contactMessages, notifications } from '@/shared/lib/db/schema'
import { cappedCount, keyset, rethrowTimeout, searchCondition } from '@/shared/lib/db/table-query'
import { secondsToWait } from '@/shared/lib/rate-limit'
import { tableQuerySchema } from '@/shared/lib/table/query'
import {
  type ContactMessagesListResponse,
  type ContactNotification,
  folderOf,
  MESSAGE_FOLDERS,
  MESSAGE_STATUSES,
  type MessageStatus,
} from '../model/types'

const NOTIFICATION_PREVIEW_MAX_LENGTH = 180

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

export const createContactMessageFn = createServerFn({ method: 'POST' })
  .validator(contactMessageInputSchema)
  .handler(async ({ data }) => {
    // Open to anyone, and every message notifies people. The production server sets the
    // address; without one (the dev server) there is nothing to count by.
    const address = getRequestHeader('x-forwarded-for')
    if (address && secondsToWait(`contact:${address}`, 5, 10 * 60_000) > 0) {
      throw new Error('Too many messages. Try again in a few minutes.')
    }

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

    const adminRecipientIds = await listUserIdsWithPermission('contact_messages.read')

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
      folder: z.enum(MESSAGE_FOLDERS).optional(),
      status: z.enum(MESSAGE_STATUSES).optional(),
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
  if (filters.folder) {
    const isIn = filters.folder === 'archived' ? eq : ne
    conditions.push(isIn(contactMessages.status, 'archived'))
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
      status: row.status as MessageStatus,
      folder: folderOf(row.status as MessageStatus),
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

export const setContactMessageStatusFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string(), status: z.enum(MESSAGE_STATUSES) }))
  .handler(async ({ data, context }) => {
    await requirePermission(context, 'contact_messages.update')
    const db = await loadDb()

    const [updated] = await db
      .update(contactMessages)
      .set({
        status: data.status,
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
  .handler(async ({ data }): Promise<{ items: ContactNotification[]; unreadCount: number }> => {
    // The bell is on every page: without the permission it is empty, not an error.
    if (!(await isAllowed('contact_messages.read'))) return { items: [], unreadCount: 0 }
    const db = await loadDb()
    const limit = Math.max(1, Math.min(data.limit, 25))
    const [rows, unreadCount] = await Promise.all([
      // Unread only: the newest messages can all be read while older ones still wait.
      db
        .select()
        .from(contactMessages)
        .where(eq(contactMessages.status, 'new'))
        .orderBy(desc(contactMessages.createdAt))
        .limit(limit),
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
  })

export const markNotificationsReadFn = createServerFn({ method: 'POST' })
  .validator(z.object({ ids: z.array(z.string()).min(1) }))
  .handler(async ({ data, context }) => {
    await requirePermission(context, 'contact_messages.read')
    const appUser = await requireCurrentAppUser()
    const db = await loadDb()

    const updateWhere = and(
      inArray(notifications.id, data.ids),
      or(eq(notifications.recipientUserId, appUser.id), isNull(notifications.recipientUserId)),
      eq(notifications.isRead, false),
    )

    await db.update(notifications).set({ isRead: true, readAt: new Date() }).where(updateWhere)

    return { success: true }
  })
