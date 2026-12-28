import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { act, render } from '@testing-library/react'
import * as React from 'react'
import { vi } from 'vite-plus/test'
import { z } from 'zod'
import { searchOneOf, tableSearch } from '@/shared/lib/table/search'
import type { TableQuery } from '@/shared/lib/table/query'
import { createLocalCollection, createRemoteCollection } from '@/shared/ui/tables/collections'
import { DataTable, type DataTableFilter } from '@/shared/ui/tables/DataTable'
import type { DataColumnDef } from '@/shared/ui/tables/features'
import { useTableData } from '@/shared/ui/tables/useTableData'

export interface Person {
  id: string
  name: string
  team: string
  /** Filled by the fake server; the browser-held lists ignore it. */
  _sort: Record<string, string>
}

export const people = (count: number): Person[] =>
  Array.from({ length: count }, (_, index) => ({
    id: String(index).padStart(3, '0'),
    name: `Person ${String(index).padStart(3, '0')}`,
    team: index % 3 === 0 ? 'Red' : 'Blue',
    _sort: {},
  }))

const columns: DataColumnDef<Person>[] = [
  { accessorKey: 'name', header: 'Name', sortable: true },
  { accessorKey: 'team', header: 'Team', sortable: true },
]

const filters: DataTableFilter[] = [
  {
    id: 'team',
    label: 'Team',
    options: [
      { label: 'Red', value: 'Red' },
      { label: 'Blue', value: 'Blue' },
    ],
  },
]

const peopleSearch = z.object({
  ...tableSearch(['name', 'team']),
  team: searchOneOf(['Red', 'Blue']),
})

const SEARCH_FIELDS = ['name']
const DEFAULT_SORT = { column: 'name', direction: 'asc' } as const

/** A server over an in-memory list, answering the way the server functions do. */
export function fakeServer(rows: Person[]) {
  const data = [...rows]
  // What the real server's patterns find, written independently of them.
  const matches = (name: string, search = '', match = search.length < 3 ? 'wordStart' : '') => {
    const value = name.toLowerCase()
    const term = search.toLowerCase()
    if (!term) return true
    if (match === 'exact') return value === term
    if (match !== 'wordStart') return value.includes(term)
    const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(^|[ \\n@.-])${literal}`).test(value)
  }
  const fetchPage = vi.fn(async (query: TableQuery, _signal?: AbortSignal) => {
    const sort = (query.sort ?? 'name') as 'name' | 'team'
    const key = (row: Person, column: 'name' | 'team') =>
      `${row[column].toLowerCase()}\u0001${row.id}`
    const matching = data
      .filter((row) => matches(row.name, query.search, query.match))
      .filter((row) => !query.filters.team || row.team === query.filters.team)
      .sort((a, b) => (key(a, sort) < key(b, sort) ? -1 : 1))
    if (query.direction === 'desc') matching.reverse()
    const { after } = query
    const past = (row: Person) =>
      !after || (query.direction === 'desc' ? key(row, sort) < after : key(row, sort) > after)
    return {
      data: matching
        .filter(past)
        .slice(0, query.limit)
        .map((row) => ({ ...row, _sort: { name: key(row, 'name'), team: key(row, 'team') } })),
      totalCount: matching.length,
    }
  })
  return { fetchPage, data }
}

export function renderTable(
  source: { rows: Person[] } | { server: ReturnType<typeof fakeServer> },
  props: { renderExpanded?: (row: Person) => React.ReactNode } = {},
  remove?: (key: string | number) => Promise<unknown>,
  url = '/',
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const server = 'server' in source ? source.server : undefined
  const collection = server
    ? createRemoteCollection<Person>({
        queryClient,
        queryKey: ['people'],
        defaultSort: { sort: 'name', direction: 'asc' },
        fetchRows: async (query, signal) => (await server.fetchPage(query, signal)).data,
        remove,
      })
    : createLocalCollection<Person>({
        queryClient,
        queryKey: ['people'],
        fetchRows: async () => (source as { rows: Person[] }).rows,
      })
  const remote = server
    ? { totalKey: ['people-total'], fetchPage: server.fetchPage, exportPath: '/people.csv' }
    : undefined

  // Renders the table again, as a resize would: tests change what the virtualizer reports.
  let repaint = () => {}
  function Harness() {
    ;[, repaint] = React.useReducer((count: number) => count + 1, 0)
    const table = useTableData<Person>({
      collection,
      searchFields: SEARCH_FIELDS,
      defaultSort: DEFAULT_SORT,
      filterIds: ['team'],
      remote,
    })
    return (
      <DataTable
        table={table}
        columns={columns}
        filters={filters}
        exportFileName="people.csv"
        {...props}
      />
    )
  }

  // The table keeps its state in the URL, so it needs a router over a history.
  // The router scrolls on navigation and jsdom cannot.
  window.scrollTo = () => {}
  const root = createRootRoute()
  const route = createRoute({
    getParentRoute: () => root,
    path: '/',
    validateSearch: peopleSearch,
    component: Harness,
  })
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: [url] }),
  })

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { collection, queryClient, router, rerender: () => act(() => repaint()) }
}
