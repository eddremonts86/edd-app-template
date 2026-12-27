---
name: data-tables
description: 'The one table system of the app: DataTable + useTableData from src/shared/ui/tables/, fed by TanStack DB collections over TanStack Query. Use when creating or changing any table or data list: columns, search, filters, sorting, infinite scroll, selection, row actions, export, optimistic updates.'
---

# Data tables

**Every table of data is a `DataTable`.** Do not build one from the raw `<Table>` primitives, and do
not add a second table component. Raw `<Table>` is only for static layout tables.

## What you get

Search, filter selects, sortable headers, infinite virtualised scrolling (30 rows a page), selection,
column visibility, CSV export, row detail on click, loading/empty/error states, cards on phones.

## The three pieces

| Piece          | Where                        | Job                                                       |
| -------------- | ---------------------------- | --------------------------------------------------------- |
| Collection     | module `api/<name>.table.ts` | how rows are fetched, updated and deleted                 |
| `useTableData` | the table component          | search, filter, sort and paging state over the collection |
| `DataTable`    | the table component          | everything on screen                                      |

## Pick the kind of list

**Finite** (the server returns the whole list): `createLocalCollection`. Search, filters and sorting
run in the browser.

```ts
export const auditCollection = perQueryClient((queryClient: QueryClient) =>
  createLocalCollection<AuditRow>({
    queryClient,
    queryKey: ['database-admin', 'audit', 'table'],
    fetchRows: () => getDbAuditLogFn(),
  }),
)
```

**Unbounded** (a database table that grows): `createRemoteCollection` plus a `RemoteSource`. Search,
filters and sorting run on the server, one page at a time, with keyset (cursor) paging. Assume
millions of rows. See `src/modules/users/api/users.table.ts`.

## The table component

```tsx
const SEARCH_FIELDS = ['name', 'email']
const DEFAULT_SORT = { column: 'createdAt', direction: 'desc' } as const

function UsersTable() {
  const table = useTableData<UserRow>({
    collection: usersCollection(useQueryClient()),
    searchFields: SEARCH_FIELDS,
    defaultSort: DEFAULT_SORT,
    remote: usersSource, // only for unbounded lists
  })
  const columns = React.useMemo<DataColumnDef<UserRow>[]>(() => [...], [t])

  return <DataTable table={table} columns={columns} filters={filters} exportFileName="users.csv" />
}
```

- Render it under `<ClientOnly fallback={<TableSkeleton />}>`: collections live in the browser.
- Keep `columns`, `filters`, `SEARCH_FIELDS` and `DEFAULT_SORT` referentially stable.
- A column is `sortable` when it says so, and exported when it has an `accessorKey`.
- `className` sets its width; the table uses a fixed layout. `minWidth` on `DataTable` makes a wide
  table scroll sideways in a narrow panel.
- Row actions are `<RowActions actions={[...]} />`: icon buttons with the label as name and tooltip.
- A column filter's `id` is the row field it compares against.

## Rules for unbounded lists

1. The server function takes `tableQuerySchema` (`@/shared/lib/table/query`), extended with an enum of
   sortable columns and of filter values, and checks the permission before querying. Keep the query
   itself in a plain function (`listUsers`) so the export can call it too.
2. Page with `keyset()` (`@/shared/lib/db/table-query`): `.where(... keys[sort].after(after, direction))`,
   `.orderBy(...keys[sort].orderBy(direction))`, `.limit(limit)`. Never `offset`. Every row carries
   `_sort`, one unique key per sortable column, and the browser orders rows by that same string.
3. Count only when `withTotal` is set, with `cappedCount()`: it stops at `COUNT_CAP` and the UI shows
   "10,000+". Show counts with `formatCount()`.
4. Index it, in `schema.ts` and in a migration: `(textOrder(column), idOrder(id))` per sortable text
   column, `(createdAt, idOrder(id))` for a time column, `(filter, createdAt, idOrder(id))` per filter,
   and a `gin_trgm_ops` index per searched column. A migration that uses `CREATE INDEX CONCURRENTLY`
   starts with `-- migrate: no-transaction` and drops the index first, so it can run again.
5. Give the `RemoteSource` an `exportPath`: a server route that answers with `csvResponse()`, which
   streams every match page by page (`src/modules/users/server/index.ts`).
6. The table stops loading at `MAX_LOADED_ROWS` and asks to narrow the search; do not remove that.
7. Never run a live query without a limit on a remote collection: it loads the whole table.

Check a new query with `EXPLAIN (ANALYZE, BUFFERS)` on a table with millions of rows: a page must be an
index scan that reads about as many rows as it returns. Known slow case: a search of one or two
characters that matches nothing reads the whole table, because trigram indexes need three.

## Changing rows

`collection.update(id, ...)` and `collection.delete(id)` apply at once and roll back if the handler
(`update` / `remove` in the collection factory) throws. Report it:
`.isPersisted.promise.catch(...)`. After a change made any other way, invalidate the module's query key:
the table and its total both live under it.
