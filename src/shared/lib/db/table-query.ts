import { type SQL, asc, desc, sql } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'

/**
 * A unique, byte-comparable ordering key for one column, returned with each row as `_sort.<column>`.
 *
 * The browser keeps the loaded rows in a TanStack DB collection and orders them itself, so it has to
 * agree exactly with `ORDER BY`. Database collations and JavaScript's text comparison do not; this key
 * under `collate "C"` does. The id suffix removes ties: without it the collection fetches every row
 * that shares the last value (the whole table when sorting by a role or a status).
 */
export function sortKey(
  column: AnyPgColumn,
  id: AnyPgColumn,
  kind: 'text' | 'time' = 'text',
): SQL<string> {
  const value =
    kind === 'time' ? sql`to_char(${column}, 'YYYY-MM-DD"T"HH24:MI:SS.US')` : sql`lower(${column})`
  return sql<string>`${value} || chr(1) || ${id}`
}

export function orderBySortKey(key: SQL, direction: 'asc' | 'desc') {
  return (direction === 'asc' ? asc : desc)(sql`(${key}) collate "C"`)
}
