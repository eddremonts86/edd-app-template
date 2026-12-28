import { z } from 'zod'

/**
 * Matches are counted up to here and shown as "10,000+" beyond it: an exact `count(*)` reads every
 * matching row, which over millions of rows costs far more than the page itself.
 */
export const COUNT_CAP = 10_000

export const formatCount = (total: number, locale?: string) =>
  total > COUNT_CAP ? `${COUNT_CAP.toLocaleString(locale)}+` : String(total)

/**
 * The `ILIKE` patterns of a server-paged search, the same on the server and in the browser. Trigram
 * indexes need three characters, so a shorter term only matches where a word starts: after a space
 * or at the start of the field. The browser reads the term back from the first pattern.
 */
export const searchPatterns = (term: string): string[] =>
  term.length < 3 ? [`% ${term}%`, `${term}%`] : [`%${term}%`]

/** What a server-paged table asks for. Each server function adds its own `sort` and `filters`. */
export const tableQuerySchema = z.object({
  search: z.string().max(200).optional(),
  direction: z.enum(['asc', 'desc']).default('desc'),
  /** The sort key of the last row already loaded: the page starts right after it. */
  after: z.string().max(2000).optional(),
  limit: z.number().int().min(1).max(200).default(30),
  /** Ask for the number of matches too. Only the header needs it, not every page. */
  withTotal: z.boolean().default(false),
})

export interface TableQuery {
  search?: string
  filters: Record<string, string>
  /** Omitted when only the total is wanted: the server applies its default order. */
  sort?: string
  direction?: 'asc' | 'desc'
  after?: string
  limit: number
  withTotal?: boolean
}
