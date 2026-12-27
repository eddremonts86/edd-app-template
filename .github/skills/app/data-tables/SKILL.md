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
filters and sorting run on the server, one page at a time. See
`src/modules/users/api/users.table.ts`.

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
   sortable columns and of filter values, and checks the permission before querying.
2. Every row carries `_sort`: one unique key per sortable column, built with `sortKey()` and ordered
   with `orderBySortKey()` (`@/shared/lib/db/table-query`). The browser orders rows by the same string,
   so both sides agree whatever the database's collation is. Without it pages overlap or skip rows.
3. Return `{ data, totalCount }`.
4. Never run a live query without a limit on a remote collection: it loads the whole table.

## Changing rows

`collection.update(id, ...)` and `collection.delete(id)` apply at once and roll back if the handler
(`update` / `remove` in the collection factory) throws. Report it:
`.isPersisted.promise.catch(...)`. After a change made any other way, invalidate the module's query key:
the table and its total both live under it.
