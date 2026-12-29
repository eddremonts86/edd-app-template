import {
  type ColumnVisibilityState,
  type Row,
  type RowData,
  type RowSelectionState,
  flexRender,
  useTable,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import {
  ChevronDown,
  ChevronUp,
  ChevronsUpDown,
  Download,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import {
  SEARCH_MODES,
  type SearchMode,
  formatCount,
  isSearchTimeout,
} from '@/shared/lib/table/query'
import { cn } from '@/shared/lib/utils'
import { SLOW_AFTER_MS, VIRTUAL_OVERSCAN, VIRTUAL_ROW_HEIGHT } from './constants'
import { downloadCsv, downloadUrl, toCsvCell } from './csv'
import { type DataColumnDef, dataTableFeatures } from './features'
import { TableEmptyState, TableErrorState, TableSkeleton } from './TableListStates'
import type { TableData } from './useTableData'

export interface DataTableFilter {
  id: string
  label: string
  options: Array<{ label: string; value: string }>
}

interface DataTableProps<TData extends RowData> {
  /** State and rows, from `useTableData` */
  table: TableData<TData>
  columns: DataColumnDef<TData>[]
  filters?: DataTableFilter[]
  /** Without it, the table offers no export. */
  exportFileName?: string
  /** Detail shown under a row when it is clicked. Return null for rows without one. */
  renderExpanded?: (row: TData) => React.ReactNode
  /** Sizing of the scrolling area; the default caps it at most of the viewport. */
  className?: string
  /** In narrower containers the table scrolls sideways instead of squeezing its columns. */
  minWidth?: number
}

type Features = typeof dataTableFeatures
type Item<TData extends RowData> = { row: Row<Features, TData>; detail?: React.ReactNode }

const SELECT_COLUMN = '__select'
const EMPTY_FILTERS: DataTableFilter[] = []
const toolbarButton =
  'h-11 px-4 gap-2 border-dashed border-border/60 hover:border-primary/30 rounded-2xl'
const headCell =
  'h-12 text-xs font-bold uppercase tracking-wider text-muted-foreground px-4 border-b border-border/40'
const bodyCell = 'h-16 py-3 px-4 text-sm border-b border-border/40 align-middle overflow-hidden'

const columnKey = <TData extends RowData>(column: DataColumnDef<TData>) =>
  String(column.id ?? (column as { accessorKey?: string }).accessorKey)

/** True once `active` has stayed true for `ms`. */
function useLasting(active: boolean, ms: number) {
  const [lasted, setLasted] = React.useState(false)
  React.useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => setLasted(true), ms)
    return () => {
      clearTimeout(timer)
      setLasted(false)
    }
  }, [active, ms])
  return active && lasted
}

/**
 * The one table of the app: search, filters, sorting, selection, column visibility, CSV export,
 * infinite, virtualised scrolling. Cards on small screens.
 */
export function DataTable<TData extends RowData>({
  table: data,
  columns,
  filters = EMPTY_FILTERS,
  exportFileName,
  renderExpanded,
  className = 'max-h-[65vh]',
  minWidth = 640,
}: DataTableProps<TData>) {
  const { t, i18n } = useTranslation()
  const isMobile = useIsMobile()
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const [columnVisibility, setColumnVisibility] = React.useState<ColumnVisibilityState>({})
  const [expanded, setExpanded] = React.useState<string | null>(null)
  // Selection belongs to the rows on screen: a new search, filter or order starts it again.
  const [selectionState, setSelectionState] = React.useState<{
    queryId: string
    value: RowSelectionState
  }>({ queryId: data.queryId, value: {} })
  const rowSelection = selectionState.queryId === data.queryId ? selectionState.value : {}

  const allColumns = React.useMemo<DataColumnDef<TData>[]>(
    () => [
      {
        id: SELECT_COLUMN,
        className: 'w-12',
        enableHiding: false,
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllRowsSelected()}
            indeterminate={!table.getIsAllRowsSelected() && table.getIsSomeRowsSelected()}
            onCheckedChange={(value) => table.toggleAllRowsSelected(!!value)}
            aria-label={t('dataTable.selectAllRows')}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            onClick={(event) => event.stopPropagation()}
            aria-label={t('dataTable.selectRow')}
          />
        ),
      },
      ...columns,
    ],
    [columns, t],
  )

  const table = useTable({
    features: dataTableFeatures,
    data: data.rows,
    columns: allColumns,
    getRowId: (row) => String((row as { id: string }).id),
    state: { columnVisibility, rowSelection },
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: (updater) =>
      setSelectionState({
        queryId: data.queryId,
        value: typeof updater === 'function' ? updater(rowSelection) : updater,
      }),
  })

  const rows = table.getRowModel().rows
  const items: Item<TData>[] = []
  for (const row of rows) {
    items.push({ row })
    const detail = expanded === row.id && renderExpanded ? renderExpanded(row.original) : null
    if (detail) items.push({ row, detail })
  }

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => VIRTUAL_ROW_HEIGHT,
    overscan: VIRTUAL_OVERSCAN,
  })
  const virtualItems = virtualizer.getVirtualItems()
  const lastIndex = virtualItems[virtualItems.length - 1]?.index ?? -1

  const { hasNextPage, isFetchingNextPage, fetchNextPage, queryId } = data
  React.useEffect(() => {
    if (!hasNextPage || isFetchingNextPage || lastIndex < items.length - 1) return
    // Deferred: while the previous page is still settling, the library ignores the request and
    // nothing would ask again.
    const timer = setTimeout(fetchNextPage)
    return () => clearTimeout(timer)
  }, [lastIndex, items.length, hasNextPage, isFetchingNextPage, fetchNextPage])

  React.useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [queryId])

  const byKey = new Map(columns.map((column) => [columnKey(column), column]))
  const label = (id: string) => {
    const header = byKey.get(id)?.header
    return typeof header === 'string' ? header : id
  }
  const hideable = table.getAllLeafColumns().filter((c) => byKey.has(c.id) && c.getCanHide())
  const selected = table.getSelectedRowModel().rows

  const handleExport = () => {
    if (!exportFileName) return
    const exportable = table.getVisibleLeafColumns().filter((c) => c.accessorFn)
    // Every match of a server-paged table can be millions of rows: the server streams that file
    // and the browser writes it to disk, so it never has to fit in this page.
    if (!selected.length && data.exportUrl) {
      downloadUrl(data.exportUrl(exportable.map((c) => ({ id: c.id, label: label(c.id) }))))
      return
    }
    const exported = selected.length ? selected.map((row) => row.original) : data.getAllRows()
    downloadCsv(exportFileName, [
      exportable.map((c) => toCsvCell(label(c.id))),
      ...exported.map((row, index) => exportable.map((c) => toCsvCell(c.accessorFn?.(row, index)))),
    ])
  }

  const toggleExpanded = (id: string) => {
    if (renderExpanded) setExpanded((current) => (current === id ? null : id))
  }

  const headerContent = (column: DataColumnDef<TData> | undefined, content: React.ReactNode) => {
    if (!column?.sortable) return content
    const key = columnKey(column)
    const active = data.sort.column === key
    let Icon = ChevronsUpDown
    if (active) Icon = data.sort.direction === 'asc' ? ChevronUp : ChevronDown
    return (
      // A plain button, so a sortable header looks exactly like the others.
      <button
        type="button"
        className="inline-flex items-center gap-1 rounded-sm uppercase tracking-wider outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => data.toggleSort(key)}
      >
        {content}
        <Icon className={cn('h-3.5 w-3.5 shrink-0', !active && 'opacity-50')} />
      </button>
    )
  }

  const ariaSort = (key: string) => {
    if (data.sort.column !== key) return undefined
    return data.sort.direction === 'asc' ? 'ascending' : 'descending'
  }

  const spacerTop = virtualItems[0]?.start ?? 0
  const spacerBottom =
    virtualizer.getTotalSize() - (virtualItems[virtualItems.length - 1]?.end ?? 0)
  const colSpan = table.getVisibleLeafColumns().length

  const timedOut = isSearchTimeout(data.error)
  // Which searches are slow cannot always be told in advance: say so when one is taking long.
  const searchingLong = useLasting(data.isSearching, SLOW_AFTER_MS)

  let body: React.ReactNode
  if (data.error && !data.rows.length) {
    body = (
      <TableErrorState
        onRetry={data.retry}
        descriptionKey={timedOut ? 'dataTable.search.timeout' : undefined}
      />
    )
  } else if (data.isLoading) {
    body = (
      <div className="p-4">
        <TableSkeleton rows={6} />
      </div>
    )
  } else if (!rows.length) {
    body = (
      <div className="flex min-h-48 py-8">
        <TableEmptyState isSearchActive={data.isFiltered} onClearSearch={data.clearFilters} />
      </div>
    )
  } else if (isMobile) {
    body = (
      <div style={{ paddingTop: spacerTop, paddingBottom: spacerBottom }}>
        {virtualItems.map(({ index }) => {
          const { row, detail } = items[index]
          return (
            <div
              key={detail ? `${row.id}:detail` : row.id}
              data-index={index}
              ref={virtualizer.measureElement}
              className="px-4 pt-3"
            >
              <div
                className="rounded-2xl border border-border/40 bg-card/80 p-4 space-y-3"
                onClick={() => toggleExpanded(row.id)}
              >
                {detail ??
                  row.getVisibleCells().map((cell) => (
                    <div key={cell.id} className="flex items-start justify-between gap-4">
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {byKey.has(cell.column.id) ? label(cell.column.id) : ''}
                      </span>
                      <div className="min-w-0 text-right text-sm">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )
        })}
      </div>
    )
  } else {
    body = (
      <Table
        className="table-fixed border-separate border-spacing-0"
        style={{ minWidth }}
        containerClassName="overflow-visible"
      >
        <TableHeader className="sticky top-0 z-20 bg-secondary/95 backdrop-blur-md shadow-sm">
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id} className="hover:bg-transparent border-none">
              {group.headers.map((header) => {
                const column = byKey.get(header.column.id)
                return (
                  <TableHead
                    key={header.id}
                    aria-sort={ariaSort(header.column.id)}
                    className={cn(headCell, column?.className, !column && 'w-12')}
                  >
                    {headerContent(
                      column,
                      flexRender(header.column.columnDef.header, header.getContext()),
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {spacerTop > 0 && (
            <tr>
              <td colSpan={colSpan} style={{ height: spacerTop }} />
            </tr>
          )}
          {virtualItems.map(({ index }) => {
            const { row, detail } = items[index]
            if (detail) {
              return (
                <TableRow
                  key={`${row.id}:detail`}
                  data-index={index}
                  ref={virtualizer.measureElement}
                >
                  <TableCell colSpan={colSpan} className="bg-muted/40 whitespace-normal">
                    {detail}
                  </TableCell>
                </TableRow>
              )
            }
            return (
              <TableRow
                key={row.id}
                data-index={index}
                ref={virtualizer.measureElement}
                data-state={row.getIsSelected() ? 'selected' : undefined}
                className={cn(
                  'hover:bg-secondary/10 transition-colors duration-200',
                  renderExpanded && 'cursor-pointer',
                )}
                onClick={() => toggleExpanded(row.id)}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className={cn(bodyCell, byKey.get(cell.column.id)?.className)}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            )
          })}
          {spacerBottom > 0 && (
            <tr>
              <td colSpan={colSpan} style={{ height: spacerBottom }} />
            </tr>
          )}
        </TableBody>
      </Table>
    )
  }

  return (
    <div className="flex w-full min-h-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <div className="relative flex-1 min-w-36 md:max-w-sm group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
          <Input
            type="search"
            aria-label={t('common.search')}
            placeholder={t('common.search')}
            value={data.search}
            onChange={(event) => data.setSearch(event.target.value)}
            className="pl-10 pr-10 h-11 bg-secondary/20 border-transparent focus:border-primary/30 focus:ring-4 focus:ring-primary/5 rounded-2xl transition-all [&::-webkit-search-cancel-button]:hidden"
          />
          {data.search && (
            <button
              type="button"
              onClick={() => data.setSearch('')}
              title={t('common.clearSearch')}
              aria-label={t('common.clearSearch')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <Select
          value={data.searchMode}
          onValueChange={(value) => data.setSearchMode(value as SearchMode)}
        >
          <SelectTrigger
            aria-label={t('dataTable.search.mode')}
            className="h-11 w-auto rounded-2xl bg-secondary/20 border-transparent"
          >
            <SelectValue>{t(`dataTable.search.${data.searchMode}`)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {SEARCH_MODES.map((mode) => (
              <SelectItem key={mode} value={mode} label={t(`dataTable.search.${mode}`)}>
                <span className="flex flex-col items-start">
                  <span>{t(`dataTable.search.${mode}`)}</span>
                  <span className="text-xs text-muted-foreground">
                    {t(`dataTable.search.${mode}Hint`)}
                  </span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {filters.map((filter) => {
          const options = [
            { value: 'all', label: `${filter.label}: ${t('dataTable.all')}` },
            ...filter.options.map((option) => ({
              value: option.value,
              label: `${filter.label}: ${option.label}`,
            })),
          ]
          return (
            <Select
              key={filter.id}
              items={options}
              value={data.filters[filter.id] ?? 'all'}
              onValueChange={(value) =>
                data.setFilter(filter.id, value === null || value === 'all' ? undefined : value)
              }
            >
              <SelectTrigger
                aria-label={filter.label}
                className="h-11 w-auto rounded-2xl bg-secondary/20 border-transparent"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )
        })}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button type="button" variant="outline" className={toolbarButton} />}
          >
            <SlidersHorizontal className="w-4 h-4" />
            {t('dataTable.columns')}
            <ChevronDown className="w-4 h-4 opacity-50" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 p-2 rounded-2xl">
            {hideable.map((column) => (
              <DropdownMenuCheckboxItem
                key={column.id}
                className="rounded-lg m-1"
                checked={column.getIsVisible()}
                onCheckedChange={(value) => column.toggleVisibility(!!value)}
              >
                {label(column.id)}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {exportFileName && (
          <Button
            type="button"
            variant="outline"
            className={toolbarButton}
            onClick={handleExport}
            disabled={!rows.length}
          >
            <Download className="w-4 h-4" />
            {t('dataTable.export')}
          </Button>
        )}
        <div
          className="ml-auto text-sm text-muted-foreground tabular-nums"
          data-testid="table-count"
          role="status"
        >
          {selected.length > 0 && `${selected.length} ${t('dataTable.selected')} · `}
          {data.rows.length} / {formatCount(data.total, i18n.language)}
        </div>
      </div>

      {(data.isSlowSearch || searchingLong) && (
        <div role="status" className="flex shrink-0 items-center gap-2 text-sm text-warning">
          {data.isSearching && <Loader2 className="w-4 h-4 shrink-0 animate-spin" />}
          {t(data.isSlowSearch ? 'dataTable.search.slow' : 'dataTable.search.running')}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border border-border/40 bg-card/30 backdrop-blur-sm shadow-sm">
        <div
          ref={scrollRef}
          data-testid="table-scroll"
          className={cn('min-h-0 overflow-auto', className)}
        >
          {body}
        </div>
        {isFetchingNextPage && (
          <div className="flex shrink-0 justify-center gap-2 border-t border-border/40 py-3 text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            {t('common.loadingMore')}
          </div>
        )}
        {data.isCapped && (
          <div className="shrink-0 border-t border-border/40 py-3 px-4 text-center text-sm text-muted-foreground">
            {t('dataTable.capped', { count: data.rows.length })}
          </div>
        )}
        {Boolean(data.error) && data.rows.length > 0 && (
          <div
            role="alert"
            className="flex shrink-0 items-center justify-center gap-3 border-t border-border/40 py-2 text-sm text-destructive"
          >
            {t(timedOut ? 'dataTable.search.timeout' : 'common.error.description')}
            <Button type="button" variant="outline" size="sm" onClick={data.retry}>
              {t('common.retry')}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
