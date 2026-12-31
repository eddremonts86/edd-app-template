import { desc, gte, lt, sql } from 'drizzle-orm'
import { loadDb } from '@/shared/lib/db/load'
import { systemErrors } from '@/shared/lib/db/schema'
import { isE2E } from '@/shared/lib/env'
import { logger } from './logger'

const KEPT_DAYS = 30
const LISTED = 100
const MESSAGE_LENGTH = 200

/** Answers the app gives on purpose: nobody has to fix them. */
const REFUSAL =
  /^(Unauthorized|Forbidden|\[|Insufficient privileges|Confirm your email|Target user not found|Too many messages|The last super admin|[a-z]+(_[a-z]+)+$)|already exists$/

/** The path without what names a person or opens something: ids, tokens and addresses. */
export function maskPath(pathname: string) {
  return pathname
    .split('/')
    .map((part) =>
      /@|%40|^\d+$/.test(part) || part.length > 24 || (part.length >= 8 && /\d/.test(part))
        ? ':id'
        : part,
    )
    .join('/')
}

/** The first line of a message without the values in it, which can be anybody's data. */
export function maskMessage(message: string) {
  return message
    .split('\n')[0]!
    .replace(/=\(.*\)/g, '=(…)')
    .replace(/\S+@\S+/g, '…')
    .replace(/\?\S+/g, '')
    .replace(/(["'`])(.*?)\1/g, (quoted, _quote, value: string) =>
      // The name of a table or column says what broke.
      /^[a-z_][a-z0-9_.]*$/.test(value) ? quoted : '"…"',
    )
    .replace(/[\w-]{25,}|\d{5,}/g, '…')
    .slice(0, MESSAGE_LENGTH)
}

/** What to store of a thrown value; null when it is not a failure. */
export function describeFailure(thrown: unknown): string | null {
  // Redirects and "not found" are thrown too, and are not errors.
  if (!(thrown instanceof Error) || thrown.name === 'ZodError') return null
  if (REFUSAL.test(thrown.message)) return null
  // A failed query says which values it was given; the reason is in its cause.
  let reason: Error = thrown
  for (let depth = 0; depth < 5 && reason.cause instanceof Error; depth += 1) reason = reason.cause
  return maskMessage(reason.message || reason.name) || reason.name
}

const reported = new WeakSet<Error>()

async function store(source: string, message: string) {
  const db = await loadDb()
  const now = new Date()
  await db
    .insert(systemErrors)
    .values({ source, message, firstSeenAt: now, lastSeenAt: now })
    .onConflictDoUpdate({
      target: [systemErrors.source, systemErrors.message],
      set: { occurrences: sql`${systemErrors.occurrences} + 1`, lastSeenAt: now },
    })
  await db
    .delete(systemErrors)
    .where(lt(systemErrors.lastSeenAt, new Date(now.getTime() - KEPT_DAYS * 86_400_000)))
}

/** Counts a failure. Never throws and is never waited for: it must not make things worse. */
export function recordFailure(source: string, failure: Error | string) {
  if (isE2E) return
  let message: string | null
  if (typeof failure === 'string') {
    message = failure
  } else {
    // One function calling another passes the same error through both.
    if (reported.has(failure)) return
    reported.add(failure)
    message = describeFailure(failure)
  }
  if (!message) return
  void store(source, message).catch(() => logger.warn('system_errors: failure not stored'))
}

export async function listFailures() {
  const db = await loadDb()
  return db
    .select()
    .from(systemErrors)
    .where(gte(systemErrors.lastSeenAt, new Date(Date.now() - KEPT_DAYS * 86_400_000)))
    .orderBy(desc(systemErrors.lastSeenAt))
    .limit(LISTED)
}
