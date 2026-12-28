import { z } from 'zod'

/**
 * Matches are counted up to here and shown as "10,000+" beyond it: an exact `count(*)` reads every
 * matching row, which over millions of rows costs far more than the page itself.
 */
export const COUNT_CAP = 10_000

export const formatCount = (total: number, locale?: string) =>
  total > COUNT_CAP ? `${COUNT_CAP.toLocaleString(locale)}+` : String(total)

/** How a search term is matched against a field. */
export const SEARCH_MATCHES = ['wordStart', 'contains', 'exact'] as const
export type SearchMatch = (typeof SEARCH_MATCHES)[number]
/** What a user can pick: `auto` chooses by the length of the term. */
export const SEARCH_MODES = ['auto', ...SEARCH_MATCHES] as const
export type SearchMode = (typeof SEARCH_MODES)[number]

/** Trigram indexes need three characters, so shorter terms match where a word starts. */
export const resolveMatch = (term: string, mode: SearchMode = 'auto'): SearchMatch => {
  if (mode !== 'auto') return mode
  return term.length < 3 ? 'wordStart' : 'contains'
}

/**
 * What a word can come after, besides the start of the field. The punctuation is what splits an
 * e-mail address, so `ex` finds `anna@example.com`. The space comes first: the browser reads the
 * term back from that pattern.
 */
const WORD_BREAKS = [' ', '\n', '@', '.', '-']

/**
 * The `ILIKE` patterns of a word-start or contains search, the same on the server and in the
 * browser. The browser reads the term and the match back from the first pattern, so a term must not begin with `%`. An exact search is
 * not a pattern: it compares lower-cased values, so `%` and `_` are ordinary characters.
 */
export const searchPatterns = (term: string, match: Exclude<SearchMatch, 'exact'>): string[] =>
  match === 'wordStart'
    ? [...WORD_BREAKS.map((before) => `%${before}${term}%`), `${term}%`]
    : [`%${term}%`]

/**
 * The same word start as one regular expression, for Postgres: a pattern per break, over two
 * columns, made the planner give up on the trigram indexes and read the whole table.
 */
export const wordStartRegex = (term: string) =>
  `(^|[${WORD_BREAKS.join('')}])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`

/** Whether no index can serve this search, so that it reads the whole table. */
export const isSlowSearch = (term: string, mode: SearchMode = 'auto') => {
  const match = resolveMatch(term, mode)
  if (!term || match === 'exact') return false
  return !/[\p{L}\p{N}]/u.test(term) || (match === 'contains' && term.length < 3)
}

/** The error message of a search the database gave up on. */
export const SEARCH_TIMEOUT = 'SEARCH_TIMEOUT'
export const isSearchTimeout = (error: unknown) =>
  error instanceof Error && error.message.includes(SEARCH_TIMEOUT)

/** What a server-paged table asks for. Each server function adds its own `sort` and `filters`. */
export const tableQuerySchema = z.object({
  search: z.string().max(200).optional(),
  /** Left out, it follows from the length of the term. */
  match: z.enum(SEARCH_MATCHES).optional(),
  direction: z.enum(['asc', 'desc']).default('desc'),
  /** The sort key of the last row already loaded: the page starts right after it. */
  after: z.string().max(2000).optional(),
  /** 0 asks for no rows: only the counters. */
  limit: z.number().int().min(0).max(200).default(30),
  /** Ask for the number of matches too. Only the header needs it, not every page. */
  withTotal: z.boolean().default(false),
})

export interface TableQuery {
  search?: string
  match?: SearchMatch
  filters: Record<string, string>
  /** Omitted when only the total is wanted: the server applies its default order. */
  sort?: string
  direction?: 'asc' | 'desc'
  after?: string
  limit: number
  withTotal?: boolean
}
