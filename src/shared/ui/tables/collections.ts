import {
  type LoadSubsetOptions,
  parseOrderByExpression,
  parseWhereExpression,
  type SyncConfig,
} from '@tanstack/db'
import { queryCollectionOptions } from '@tanstack/query-db-collection'
import { BasicIndex, createCollection } from '@tanstack/react-db'
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { type SearchMatch, type TableQuery, isSearchTimeout } from '@/shared/lib/table/query'

/** The most rows one request to the server may ask for. */
const MAX_PAGE = 200

interface Where {
  lowered?: string[]
  search?: string
  match?: SearchMatch
  filters: Record<string, string>
  tieProbe?: boolean
}

const mergeWhere = (a: Where, b: Where): Where => ({
  search: a.search ?? b.search,
  match: a.match ?? b.match,
  filters: { ...a.filters, ...b.filters },
  tieProbe: a.tieProbe || b.tieProbe,
})

/** The reverse of `searchPatterns`, from its first pattern. */
function readSearch(pattern: string): { search: string; match: SearchMatch } {
  return pattern.startsWith('% ')
    ? { search: pattern.slice(2, -1), match: 'wordStart' }
    : { search: pattern.slice(1, -1), match: 'contains' }
}

/**
 * Translate what a live query asks of an on-demand collection into a server request.
 * Returns `null` when there is nothing to ask for.
 */
export function toTableQuery(
  options: LoadSubsetOptions | undefined,
  defaultSort: Pick<TableQuery, 'sort' | 'direction'>,
): TableQuery | null {
  const where = parseWhereExpression<Where>(options?.where, {
    handlers: {
      and: (...parts: Where[]) => parts.reduce(mergeWhere),
      // The only `or` a table builds is one search term over several columns.
      or: (first: Where) => first,
      // `lower(field) = term` is an exact search; any other equality is a filter.
      lower: (field: string[]) => ({ lowered: field }) as Where,
      eq: (field: string[] | Where, value: unknown): Where => {
        if (!Array.isArray(field)) return { search: String(value), match: 'exact', filters: {} }
        return field[0] === '_sort'
          ? { filters: {}, tieProbe: true }
          : { filters: { [field[0]]: String(value) } }
      },
      ilike: (_field: string[], pattern: string): Where => ({
        ...readSearch(pattern),
        filters: {},
      }),
    },
  }) ?? { filters: {} }

  // The collection asks for the rows tied with the last one it holds. Sort keys are unique.
  if (where.tieProbe) return null

  const [order] = parseOrderByExpression(options?.orderBy)
  return {
    search: where.search,
    match: where.match,
    filters: where.filters,
    sort: order ? String(order.field[order.field.length - 1]) : defaultSort.sort,
    direction: order ? order.direction : defaultSort.direction,
    after: cursorOf(options),
    limit: options?.limit ?? MAX_PAGE,
  }
}

/** The collection says where a page starts as `_sort.<column> > last` (or `<`). */
function cursorOf(options: LoadSubsetOptions | undefined): string | undefined {
  const value = (_field: string[], last: unknown) => String(last)
  return (
    parseWhereExpression<string>(options?.cursor?.whereFrom, {
      handlers: { gt: value, lt: value },
    }) ?? undefined
  )
}

/** A request for more than one page (a refresh of everything loaded) is read page by page. */
export async function fetchInPages<TRow extends { _sort: Record<string, string> }>(
  query: TableQuery,
  fetchRows: (query: TableQuery, signal?: AbortSignal) => Promise<TRow[]>,
  signal?: AbortSignal,
) {
  const rows: TRow[] = []
  let after = query.after
  while (rows.length < query.limit) {
    const limit = Math.min(query.limit - rows.length, MAX_PAGE)
    const page = await fetchRows({ ...query, after, limit }, signal)
    rows.push(...page)
    if (page.length < limit) break
    after = page[page.length - 1]._sort[query.sort!]
  }
  return rows
}

/**
 * Keep the rows of the page being left until the requests in flight have answered. A request still
 * running has no rows to keep: it is released at once, which aborts it. Dropping loaded rows
 * first makes the new live query lose rows it already shows before it has any of its own: the library
 * then asks for every matching row at once and the table can end up empty.
 */
function releaseAfterLoads<TRow extends object, TOptions>(
  options: TOptions & { sync: SyncConfig<TRow, string | number> },
) {
  const { sync } = options.sync
  options.sync.sync = (params) => {
    const result = sync(params)
    if (!result || typeof result === 'function' || !result.loadSubset) return result
    const { loadSubset, unloadSubset } = result
    const inFlight = new Set<Promise<void>>()
    const pending = new WeakSet<object>()
    return {
      ...result,
      loadSubset: (subset) => {
        const loaded = loadSubset(subset)
        if (loaded instanceof Promise) {
          pending.add(subset)
          const done = () => {
            pending.delete(subset)
            inFlight.delete(settled)
          }
          const settled: Promise<void> = loaded.then(done, done)
          inFlight.add(settled)
        }
        return loaded
      },
      unloadSubset: (subset) => {
        if (inFlight.size === 0 || pending.has(subset)) unloadSubset?.(subset)
        // A task later, so the library has taken note of the answer first.
        else void Promise.all(inFlight).then(() => setTimeout(() => unloadSubset?.(subset)))
      },
    }
  }
  return options
}

/** As many retries as the app configured, but none for a search the database gave up on. */
export function tableRetry(queryClient: QueryClient) {
  const configured = queryClient.getDefaultOptions().queries?.retry
  const limit = typeof configured === 'number' ? configured : configured === false ? 0 : 3
  return (failures: number, error: unknown) => !isSearchTimeout(error) && failures < limit
}

/** Collections hold server data, so there is one per QueryClient (and so one per SSR request). */
export function perQueryClient<TResult>(
  create: (queryClient: QueryClient, key: string) => TResult,
) {
  const cache = new WeakMap<QueryClient, Map<string, TResult>>()
  return (queryClient: QueryClient, key = '') => {
    let byKey = cache.get(queryClient)
    if (!byKey) {
      byKey = new Map()
      cache.set(queryClient, byKey)
    }
    let value = byKey.get(key)
    if (value === undefined) {
      value = create(queryClient, key)
      byKey.set(key, value)
    }
    return value
  }
}

interface CollectionConfig<TRow extends object> {
  queryClient: QueryClient
  /** Prefix it with the module's query key so that invalidating the module refetches the table. */
  queryKey: QueryKey
  /** Persist an optimistic `collection.update`. Throwing rolls it back. */
  update?: (row: TRow) => Promise<unknown>
  /** Persist an optimistic `collection.delete`. Throwing rolls it back. */
  remove?: (key: string) => Promise<unknown>
}

function mutationHandlers<TRow extends object>({
  queryClient,
  queryKey,
  update,
  remove,
}: CollectionConfig<TRow>) {
  // The optimistic state is dropped when a handler returns, so fetch the saved rows first. If the
  // module's own invalidation is already fetching them, wait for that one instead of starting again.
  const persist = async (writes: Array<Promise<unknown>>) => {
    await Promise.all(writes)
    await queryClient.invalidateQueries({ queryKey }, { cancelRefetch: false })
    return { refetch: false }
  }
  return {
    onUpdate: update
      ? ({ transaction }: { transaction: { mutations: Array<{ modified: TRow }> } }) =>
          persist(transaction.mutations.map((m) => update(m.modified)))
      : undefined,
    onDelete: remove
      ? ({ transaction }: { transaction: { mutations: Array<{ key: unknown }> } }) =>
          persist(transaction.mutations.map((m) => remove(String(m.key))))
      : undefined,
  }
}

/** Server-paged rows: search, filters, order and paging are all answered by `fetchRows`. */
export function createRemoteCollection<TRow extends { id: string; _sort: Record<string, string> }>({
  fetchRows,
  defaultSort,
  ...config
}: CollectionConfig<TRow> & {
  fetchRows: (query: TableQuery, signal?: AbortSignal) => Promise<TRow[]>
  defaultSort: Pick<TableQuery, 'sort' | 'direction'>
}) {
  const options = queryCollectionOptions<TRow>({
    id: JSON.stringify(config.queryKey),
    queryKey: config.queryKey,
    queryClient: config.queryClient,
    getKey: (row) => row.id,
    syncMode: 'on-demand',
    autoIndex: 'eager',
    defaultIndexType: BasicIndex,
    // Match `collate "C"` on the server: see `sortKey`.
    defaultStringCollation: { stringSort: 'lexical' },
    queryFn: async (context) => {
      const query = toTableQuery(context.meta?.loadSubsetOptions, defaultSort)
      return query ? fetchInPages(query, fetchRows, context.signal) : []
    },
    retry: tableRetry(config.queryClient),
    ...mutationHandlers(config),
  })
  return createCollection(releaseAfterLoads(options))
}

/** A short list loaded whole: search, filters and order happen in the browser. */
export function createLocalCollection<TRow extends { id: string }>({
  fetchRows,
  refetchInterval,
  ...config
}: CollectionConfig<TRow> & {
  fetchRows: () => Promise<TRow[]>
  refetchInterval?: number
}) {
  return createCollection(
    queryCollectionOptions<TRow>({
      id: JSON.stringify(config.queryKey),
      queryKey: config.queryKey,
      queryClient: config.queryClient,
      getKey: (row) => row.id,
      queryFn: fetchRows,
      refetchInterval,
      ...mutationHandlers(config),
    }),
  )
}
