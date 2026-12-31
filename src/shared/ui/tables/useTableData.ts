import type { Collection, InitialQueryBuilder } from '@tanstack/react-db'
import { eq, ilike, lower, or, useLiveInfiniteQuery, useLiveQuery } from '@tanstack/react-db'
import type { QueryKey } from '@tanstack/react-query'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as React from 'react'
import { useRouteSearch } from '@/shared/hooks/use-route-search'
import {
  type SearchMode,
  type TableQuery,
  SEARCH_MODES,
  isSlowSearch,
  resolveMatch,
  searchPatterns,
} from '@/shared/lib/table/query'
import { tableRetry } from './collections'
import { MAX_LOADED_ROWS, SEARCH_DEBOUNCE_MS, TABLE_PAGE_SIZE } from './constants'

export interface TableSort {
  column: string
  direction: 'asc' | 'desc'
}

/** Given for server-paged collections; without it the collection holds the whole list. */
export interface RemoteSource<TRow> {
  /** A query key under the module's own, so that invalidating the module refreshes the count. */
  totalKey: QueryKey
  fetchPage: (
    query: TableQuery,
    signal?: AbortSignal,
  ) => Promise<{ data: TRow[]; totalCount: number }>
  /** Where every match can be downloaded as a CSV the server streams. */
  exportPath: string
}

/** The header cell and the row field of one exported column. */
export interface ExportColumn {
  id: string
  label: string
}

/**
 * How many rows match, plus whatever else the list response carries. Components asking for the same
 * search and filters share one request.
 */
export function useTableTotal<TResponse extends { totalCount: number }>(
  remote:
    | {
        totalKey: QueryKey
        fetchPage: (query: TableQuery, signal?: AbortSignal) => Promise<TResponse>
      }
    | undefined,
  search = '',
  filters: Record<string, string> = {},
  mode: SearchMode = 'auto',
) {
  const match = search ? resolveMatch(search, mode) : undefined
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: [...(remote?.totalKey ?? ['table-total']), search, match, filters],
    // Reading `signal` aborts the request once the term or the mode moves on.
    queryFn: ({ signal }) =>
      remote!.fetchPage(
        // No rows: fetching even one, in date order, reads the whole table for a rare term.
        { search: search || undefined, match, filters, limit: 0, withTotal: true },
        signal,
      ),
    retry: tableRetry(queryClient),
    enabled: Boolean(remote),
    placeholderData: (previous) => previous,
  })
}

interface UseTableDataOptions<TRow extends object> {
  collection: Collection<TRow, string | number>
  searchFields: string[]
  defaultSort: TableSort
  /** The search params that filter the table, each named after the column it filters. */
  filterIds?: readonly string[]
  /** What a filter is when the URL does not say. It does not count as filtering. */
  defaultFilters?: Record<string, string>
  remote?: RemoteSource<TRow>
}

export interface TableData<TRow> {
  rows: TRow[]
  total: number
  hasNextPage: boolean
  isFetchingNextPage: boolean
  fetchNextPage: () => void
  isLoading: boolean
  error: unknown
  retry: () => void
  search: string
  setSearch: (value: string) => void
  searchMode: SearchMode
  setSearchMode: (mode: SearchMode) => void
  /** A server-paged search no index can serve: it reads the whole table. */
  isSlowSearch: boolean
  isSearching: boolean
  filters: Record<string, string>
  setFilter: (id: string, value: string | undefined) => void
  isFiltered: boolean
  clearFilters: () => void
  sort: TableSort
  toggleSort: (column: string) => void
  /** Changes when the set of rows being looked at changes. */
  queryId: string
  /** The table stopped loading although more rows match: the search or filters need narrowing. */
  isCapped: boolean
  /** Server-paged tables: the URL that streams every match as CSV. */
  exportUrl?: (columns: ExportColumn[]) => string
  /** Browser-held tables: every matching row, in the order on screen. */
  getAllRows: () => TRow[]
}

type Expression = Parameters<typeof ilike>[0]

/** A field of the row chosen at run time, which the builder's static types cannot express. */
const field = (row: unknown, ...path: string[]) =>
  path.reduce((value, key) => (value as Record<string, unknown>)[key], row) as Expression

/** Collections made by this module's factories carry their load error on `utils`. */
const utilsOf = (collection: object) =>
  (collection as { utils?: { lastError?: unknown; clearError?: () => unknown } }).utils

export function useTableData<TRow extends object>({
  collection,
  searchFields,
  defaultSort,
  filterIds = [],
  defaultFilters,
  remote,
}: UseTableDataOptions<TRow>): TableData<TRow> {
  // Search, filters and order live in the URL, so a reload, a link or going back restores them.
  const [params, setParams] = useRouteSearch()
  const box = useSearchBox(params.q ?? '', (q) => setParams({ q: q || undefined }))
  // Backslashes are an escape character to Postgres and not to the browser-side match, and a
  // leading `%` would be read back as part of the pattern.
  const search = (params.q ?? '').replaceAll('\\', '').trim().replace(/^%+/, '')
  const [searchMode, setSearchMode] = useStoredSearchMode(collection.id)
  const chosen = Object.fromEntries(
    filterIds.flatMap((id) => (params[id] ? [[id, params[id]]] : [])),
  )
  const filters: Record<string, string> = { ...defaultFilters, ...chosen }
  const sort: TableSort = {
    column: params.sort ?? defaultSort.column,
    direction: (params.dir as TableSort['direction'] | undefined) ?? defaultSort.direction,
  }

  const matching = (q: InitialQueryBuilder) => {
    let query = q.from({ row: collection as unknown as Collection<object, string | number> })
    if (search) {
      query = query.where(({ row }) => {
        const match = resolveMatch(search, searchMode)
        const [first, second, ...rest] = searchFields.flatMap((name) =>
          match === 'exact'
            ? [eq(lower(field(row, name)), search.toLowerCase())]
            : searchPatterns(search, match).map((pattern) => ilike(field(row, name), pattern)),
        )
        return second ? or(first, second, ...rest) : first
      })
    }
    for (const [name, value] of Object.entries(filters)) {
      query = query.where(({ row }) => eq(field(row, name), value))
    }
    return query
  }

  const count = useTableTotal(remote, search, filters, searchMode)
  const [attempt, setAttempt] = React.useState(0)
  const match = search ? resolveMatch(search, searchMode) : undefined
  const queryId = JSON.stringify([collection.id, search, match, filters])
  const sortPath = remote ? ['_sort', sort.column] : [sort.column]

  const page = useLiveInfiniteQuery(
    (q) => matching(q).orderBy(({ row }) => field(row, ...sortPath), sort.direction),
    {
      pageSize: TABLE_PAGE_SIZE,
      queryKey: ['table', queryId, sort.column, sort.direction, attempt],
    },
  )
  // A server-paged collection must never be queried without a limit: that loads the whole table.
  const everything = useLiveQuery({
    queryKey: ['table-all', queryId, Boolean(remote), attempt],
    query: (q) => (remote ? undefined : matching(q)),
  }) as { data?: TRow[] }

  const rows = page.data as TRow[]
  const total = remote ? (count.data?.totalCount ?? rows.length) : (everything.data?.length ?? 0)

  // ponytail: a hard stop keeps the browser's memory flat over millions of rows; a sliding window
  // that drops old pages is the upgrade if anyone needs to scroll past it.
  const isCapped = Boolean(remote) && rows.length >= MAX_LOADED_ROWS && page.hasNextPage

  return {
    rows,
    total,
    isCapped,
    hasNextPage: page.hasNextPage && !isCapped,
    isFetchingNextPage: page.isFetchingNextPage,
    fetchNextPage: page.fetchNextPage,
    isLoading: page.isLoading,
    error: count.error ?? page.error ?? utilsOf(collection)?.lastError,
    retry: () => {
      if (remote) void count.refetch()
      // A live query that failed stays failed: clear the source, then ask again with a new one.
      void Promise.resolve(utilsOf(collection)?.clearError?.())
        .catch(() => undefined)
        .then(() => setAttempt((value) => value + 1))
    },
    search: box.text,
    setSearch: box.type,
    searchMode,
    setSearchMode,
    isSlowSearch: Boolean(remote) && isSlowSearch(search, searchMode),
    isSearching: Boolean(search) && (page.isLoading || count.isFetching),
    filters,
    setFilter: (id, value) => setParams({ [id]: value }),
    isFiltered: Boolean(box.text) || Object.keys(chosen).length > 0,
    clearFilters: () => {
      box.reset()
      setParams(Object.fromEntries(['q', ...filterIds].map((id) => [id, undefined])))
    },
    sort,
    toggleSort: (column) => {
      const direction = sort.column === column && sort.direction === 'asc' ? 'desc' : 'asc'
      // The default order needs no params.
      const isDefault = column === defaultSort.column && direction === defaultSort.direction
      setParams({
        sort: isDefault ? undefined : column,
        dir: isDefault ? undefined : direction,
      })
    },
    queryId: JSON.stringify([queryId, sort]),
    exportUrl: remote
      ? (columns) => {
          const params = new URLSearchParams({
            ...filters,
            sort: sort.column,
            direction: sort.direction,
          })
          if (match) {
            params.set('search', search)
            params.set('match', match)
          }
          for (const column of columns) params.append('column', `${column.id}:${column.label}`)
          return `${remote.exportPath}?${params}`
        }
      : undefined,
    getAllRows: () => inOrder(everything.data ?? [], sort),
  }
}

/** What the search box shows: typed text reaches the URL once typing pauses. */
function useSearchBox(inUrl: string, write: (text: string) => void) {
  const [text, setText] = React.useState(inUrl)
  const written = React.useRef(inUrl)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  // The URL moved by itself (back, forward, a link): the box follows it.
  React.useEffect(() => {
    if (inUrl === written.current) return
    clearTimeout(timer.current)
    written.current = inUrl
    setText(inUrl)
  }, [inUrl])
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const type = (next: string) => {
    setText(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      written.current = next
      write(next)
    }, SEARCH_DEBOUNCE_MS)
  }
  /** Empties the box; the caller drops the param together with whatever else it clears. */
  const reset = () => {
    clearTimeout(timer.current)
    written.current = ''
    setText('')
  }
  return { text, type, reset }
}

const modeListeners = new Set<() => void>()
const onModeChange = (listener: () => void) => {
  modeListeners.add(listener)
  return () => modeListeners.delete(listener)
}

/** The search mode a user picked for one table, kept in this browser. */
function useStoredSearchMode(tableId: string) {
  const key = `table-search-mode:${tableId}`
  const mode = React.useSyncExternalStore(
    onModeChange,
    () => {
      const stored = window.localStorage.getItem(key) as SearchMode
      return SEARCH_MODES.includes(stored) ? stored : 'auto'
    },
    // The server renders without it.
    (): SearchMode => 'auto',
  )
  const pick = (next: SearchMode) => {
    window.localStorage.setItem(key, next)
    modeListeners.forEach((listener) => listener())
  }
  return [mode, pick] as const
}

/** The unlimited query is unordered; export follows the order on screen. */
function inOrder<TRow>(rows: TRow[], { column, direction }: TableSort): TRow[] {
  const value = (row: TRow) => String((row as Record<string, unknown>)[column] ?? '')
  const sign = direction === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => sign * value(a).localeCompare(value(b)))
}
