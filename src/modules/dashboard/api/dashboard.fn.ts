import { createServerFn } from '@tanstack/react-start'
import { asc, count, desc, eq, gt, gte, sql } from 'drizzle-orm'
import { z } from 'zod'
import { isAllowed } from '@/shared/lib/auth/authorize'
import { requireAuthUser } from '@/shared/lib/auth/server'
import { loadDb } from '@/shared/lib/db/load'
import { authSessions, contactMessages, users } from '@/shared/lib/db/schema'
import { isE2E } from '@/shared/lib/env'
import { accountTrend, DAY_MS, tally, TREND_DAYS } from '../model/stats'

const ROLES = ['super_admin', 'admin', 'user'] as const
const PROVIDERS = ['better-auth', 'clerk', 'local'] as const
const PROJECT_TYPES = ['saas', 'landing', 'webapp'] as const
const QUEUE_ROWS = 3
const RECENT_ACCOUNTS = 5
const PREVIEW_LENGTH = 300

export interface RecentSignup {
  id: string
  name: string
  email: string
  avatar: string | null
  role: string
  provider: string
  createdAt: string
}

export interface UnreadMessage {
  id: string
  email: string
  projectType: string
  message: string | null
  createdAt: string
}

export interface DashboardStats {
  /** When the numbers were read. */
  asOf: string
  /** Null, like `sessions`, for a caller without `users.read`. */
  users: {
    total: number
    newThisWeek: number
    newLastWeek: number
    /** Accounts per 24 hours, counted back from `asOf`; the first is the last 24 hours. */
    newByDay: number[]
    /** An undeclared role or provider is counted under `other`. */
    byRole: Record<string, number>
    byProvider: Record<string, number>
  } | null
  /** Null for a caller without `contact_messages.read`. */
  contactMessages: {
    total: number
    unread: number
    newThisWeek: number
    unreadByType: Record<string, number>
    /** The ones that have waited longest, first. */
    oldestUnread: UnreadMessage[]
  } | null
  sessions: {
    active: number
  } | null
  recentSignups: RecentSignup[]
}

/** Invented numbers for test runs. They add up like real ones do. */
function sampleStats(now: Date): DashboardStats {
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString()
  const account = (name: string, days: number, role: string, provider: string): RecentSignup => ({
    id: `sample-${name.toLowerCase()}`,
    name: `${name} Sample`,
    email: `${name.toLowerCase()}@example.com`,
    avatar: null,
    role,
    provider,
    createdAt: ago(days),
  })
  const recentSignups = [
    account('Ada', 1.2, 'user', 'better-auth'),
    account('Ben', 4.5, 'user', 'clerk'),
    account('Cleo', 9.5, 'user', 'local'),
    account('Dan', 40, 'admin', 'better-auth'),
    account('Eva', 90, 'super_admin', 'local'),
  ]
  const countBy = (key: 'role' | 'provider', known: readonly string[]) =>
    tally(
      recentSignups.map((row) => ({ key: row[key], total: 1 })),
      known,
    )
  const byRole = countBy('role', ROLES)

  return {
    asOf: now.toISOString(),
    users: {
      total: byRole.total,
      byRole: byRole.parts,
      byProvider: countBy('provider', PROVIDERS).parts,
      ...accountTrend([1, 4, 9].map((day) => ({ day, total: 1 }))),
    },
    contactMessages: {
      total: 4,
      unread: 2,
      newThisWeek: 2,
      unreadByType: { saas: 1, landing: 1, webapp: 0 },
      oldestUnread: [
        {
          id: 'sample-message-1',
          email: 'fran@example.com',
          projectType: 'saas',
          message: 'We are moving a billing portal to a new stack and need an estimate this month.',
          createdAt: ago(3.2),
        },
        {
          id: 'sample-message-2',
          email: 'gil@example.com',
          projectType: 'landing',
          message: null,
          createdAt: ago(0.2),
        },
      ],
    },
    sessions: { active: 1 },
    recentSignups,
  }
}

type Db = Awaited<ReturnType<typeof loadDb>>

async function readContactStats(db: Db, weekAgo: Date) {
  const isUnread = eq(contactMessages.status, 'new')
  const [byStatus, [{ total: newThisWeek }], byTypeRows, oldestUnread] = await Promise.all([
    db
      .select({ status: contactMessages.status, total: count() })
      .from(contactMessages)
      .groupBy(contactMessages.status),
    db
      .select({ total: count() })
      .from(contactMessages)
      .where(gte(contactMessages.createdAt, weekAgo)),
    db
      .select({ key: contactMessages.projectType, total: count() })
      .from(contactMessages)
      .where(isUnread)
      .groupBy(contactMessages.projectType),
    db
      .select({
        id: contactMessages.id,
        email: contactMessages.email,
        projectType: contactMessages.projectType,
        message: sql<string | null>`left(${contactMessages.message}, ${PREVIEW_LENGTH})`,
        createdAt: contactMessages.createdAt,
      })
      .from(contactMessages)
      .where(isUnread)
      .orderBy(asc(contactMessages.createdAt))
      .limit(QUEUE_ROWS),
  ])
  const unread = tally(byTypeRows, PROJECT_TYPES)

  return {
    total: byStatus.reduce((total, row) => total + Number(row.total), 0),
    unread: unread.total,
    newThisWeek: Number(newThisWeek),
    unreadByType: unread.parts,
    oldestUnread: oldestUnread.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
  }
}

async function readUserStats(db: Db, now: Date) {
  // Whole 24-hour steps back from now. Both sides are UTC without a zone, as the column is.
  const day = sql<number>`floor(extract(epoch from (${now.toISOString()}::timestamp - ${users.createdAt})) / 86400)::int`
  const [roleRows, providerRows, dayRows, [{ total: active }], recentRows] = await Promise.all([
    db.select({ key: users.role, total: count() }).from(users).groupBy(users.role),
    db.select({ key: users.provider, total: count() }).from(users).groupBy(users.provider),
    db
      .select({ day, total: count() })
      .from(users)
      .where(gt(users.createdAt, new Date(now.getTime() - TREND_DAYS * DAY_MS)))
      .groupBy(sql`1`),
    db.select({ total: count() }).from(authSessions).where(gt(authSessions.expiresAt, now)),
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        avatar: users.avatar,
        role: users.role,
        provider: users.provider,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(RECENT_ACCOUNTS),
  ])
  const byRole = tally(roleRows, ROLES)

  return {
    users: {
      total: byRole.total,
      byRole: byRole.parts,
      byProvider: tally(providerRows, PROVIDERS).parts,
      ...accountTrend(dayRows),
    },
    sessions: { active: Number(active) },
    recentSignups: recentRows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
  }
}

export const getDashboardStatsFn = createServerFn({ method: 'GET' })
  .validator(z.void())
  .handler(async (): Promise<DashboardStats> => {
    const now = new Date()
    if (isE2E) return sampleStats(now)
    await requireAuthUser()

    const db = await loadDb()
    const [mayReadMessages, mayReadUsers] = await Promise.all([
      isAllowed('contact_messages.read'),
      // Accounts, sign-ups and sessions describe other people.
      isAllowed('users.read'),
    ])
    const [contactStats, userStats] = await Promise.all([
      mayReadMessages ? readContactStats(db, new Date(now.getTime() - 7 * DAY_MS)) : null,
      mayReadUsers
        ? readUserStats(db, now)
        : { users: null, sessions: null, recentSignups: [] as RecentSignup[] },
    ])

    return { asOf: now.toISOString(), contactMessages: contactStats, ...userStats }
  })
