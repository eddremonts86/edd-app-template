import { type SQL, asc, count, desc, ilike, or, sql } from 'drizzle-orm'
import type { AnyPgColumn, PgTable } from 'drizzle-orm/pg-core'
import {
  COUNT_CAP,
  SEARCH_TIMEOUT,
  type SearchMatch,
  resolveMatch,
  searchPatterns,
  wordStartRegex,
} from '../table/query'
import type { loadDb } from './load'

/**
 * Accented letters sort with their base letter. `å`, `æ` and `ø` are left alone: in Danish they are
 * letters of their own, after `z`.
 */
const ACCENTED = 'áàâäãéèêëíìîïóòôöõúùûüçñýÿ'
const PLAIN = 'aaaaaeeeeiiiiooooouuuucnyy'

const literal = (value: string) => sql.raw(`'${value}'`)

/**
 * The text a column is ordered by. Indexes are built on exactly this expression (see `schema.ts`),
 * with immutable functions only, so that Postgres can read a page straight from the index.
 */
export function textOrder(column: AnyPgColumn): SQL {
  return sql`(translate(lower(${column}), ${literal(ACCENTED)}, ${literal(PLAIN)}) collate "C")`
}

/** Ids break ties, byte by byte like the rest of the key. */
export function idOrder(id: AnyPgColumn): SQL {
  return sql`(${id} collate "C")`
}

/** Rows where any of the columns matches the search term. */
export function searchCondition(
  columns: AnyPgColumn[],
  term: string,
  mode?: SearchMatch,
): SQL | undefined {
  const match = resolveMatch(term, mode)
  // Served by the `lower(column)` indexes.
  if (match === 'exact') {
    return or(...columns.map((column) => sql`lower(${column}) = lower(${term})`))
  }
  if (match === 'wordStart') {
    const pattern = wordStartRegex(term)
    return or(...columns.map((column) => sql`${column} ~* ${pattern}`))
  }
  const [pattern] = searchPatterns(term, match)
  return or(...columns.map((column) => ilike(column, pattern)))
}

/** A statement the timeout cut off reaches the browser as `SEARCH_TIMEOUT`, not as its SQL. */
export function rethrowTimeout(error: unknown): never {
  const { code, cause } = (error ?? {}) as { code?: string; cause?: { code?: string } }
  if ((cause?.code ?? code) === '57014') throw new Error(SEARCH_TIMEOUT)
  throw error
}

/**
 * Keyset paging over one column plus the id.
 *
 * Each row carries `_sort.<column>`, the value and the id joined by `\x01`. The browser keeps the
 * loaded rows in a TanStack DB collection and orders them itself by that string, so it agrees exactly
 * with `ORDER BY`; the next page is the rows after the last one's key, so page 10,000 costs the same
 * as page 1.
 */
export function keyset(column: AnyPgColumn, id: AnyPgColumn, kind: 'text' | 'time' = 'text') {
  const value = kind === 'time' ? sql`${column}` : textOrder(column)
  const shown =
    kind === 'time' ? sql`to_char(${column}, 'YYYY-MM-DD"T"HH24:MI:SS.US')` : textOrder(column)
  return {
    key: sql<string>`${shown} || chr(1) || ${id}`,
    /**
     * `matchesFirst` is for a search that finds few rows by its own index. Otherwise Postgres may
     * walk the index of the sort order hoping to meet them early, and reads the whole table when
     * they all sit at the far end. It has no index for the expression used instead.
     */
    orderBy: (direction: 'asc' | 'desc', matchesFirst = false) => {
      const order = direction === 'asc' ? asc : desc
      const unindexed = kind === 'time' ? sql`(${value} + interval '0')` : sql`(${value} || '')`
      return [order(matchesFirst ? unindexed : value), order(idOrder(id))]
    },
    after: (cursor: string | undefined, direction: 'asc' | 'desc'): SQL | undefined => {
      if (!cursor) return undefined
      const split = cursor.lastIndexOf('\u0001')
      const last = cursor.slice(0, split)
      const bound = kind === 'time' ? sql`${last}::timestamp` : sql`${last}`
      const operator = sql.raw(direction === 'asc' ? '>' : '<')
      return sql`(${value}, ${idOrder(id)}) ${operator} (${bound}, ${cursor.slice(split + 1)})`
    },
  }
}

/** How many rows match, counted no further than one past `COUNT_CAP`. */
export async function cappedCount(
  db: Awaited<ReturnType<typeof loadDb>>,
  table: PgTable,
  where: SQL | undefined,
): Promise<number> {
  const matches = db
    .select({ one: sql`1`.as('one') })
    .from(table)
    .where(where)
    .limit(COUNT_CAP + 1)
    .as('matches')
  const [{ total }] = await db.select({ total: count() }).from(matches)
  return Number(total) || 0
}
