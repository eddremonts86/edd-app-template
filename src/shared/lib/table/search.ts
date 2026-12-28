import { z } from 'zod'

/**
 * Search params for `validateSearch`. A value that does not fit is dropped, so an old or hand-typed
 * link still opens its page.
 */
export const searchText = z
  // The router reads `?q=12` as a number.
  .union([z.string(), z.number(), z.boolean()])
  .transform(String)
  .optional()
  .catch(undefined)

export const searchOneOf = <const TValues extends readonly [string, ...string[]]>(
  values: TValues,
) => z.enum(values).optional().catch(undefined)

/**
 * The search, sort and direction of one table; add its filters next to them. Every sortable column
 * must be listed: the order of one that is not is dropped, and clicking its header does nothing.
 */
export const tableSearch = <const TColumns extends readonly [string, ...string[]]>(
  sortColumns: TColumns,
) => ({
  q: searchText,
  sort: searchOneOf(sortColumns),
  dir: searchOneOf(['asc', 'desc']),
})
