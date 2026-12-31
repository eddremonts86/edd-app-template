import { IconAlertCircle, IconCheck } from '@tabler/icons-react'
import { useLiveQuery } from '@tanstack/react-db'
import { useQueryClient } from '@tanstack/react-query'
import { ClientOnly } from '@tanstack/react-router'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import {
  type DataColumnDef,
  DataTable,
  TablePage,
  TableSkeleton,
  useTableData,
} from '@/shared/ui/tables'
import { type AuditRow, auditCollection } from '../api/db-admin.tables'

const SEARCH_FIELDS = ['actor', 'action', 'message']
const DEFAULT_SORT = { column: 'timestamp', direction: 'desc' } as const
const FILTER_IDS = ['action', 'result']

function renderDiff(entry: AuditRow) {
  if (!entry.diff) return null
  return (
    <pre className="text-xs whitespace-pre-wrap break-all font-mono">
      {JSON.stringify(JSON.parse(entry.diff), null, 2)}
    </pre>
  )
}

function AuditTable({ title, description }: Readonly<{ title: string; description: string }>) {
  const { t } = useTranslation()
  const collection = auditCollection(useQueryClient())
  const table = useTableData<AuditRow>({
    collection,
    searchFields: SEARCH_FIELDS,
    defaultSort: DEFAULT_SORT,
    filterIds: FILTER_IDS,
  })
  const { data: entries } = useLiveQuery((q) => q.from({ entry: collection }))

  const filters = React.useMemo(
    () => [
      {
        id: 'action',
        label: t('databaseAdmin.audit.action'),
        options: [...new Set(entries.map((entry) => entry.action))]
          .sort()
          .map((value) => ({ value, label: value })),
      },
      {
        id: 'result',
        label: t('databaseAdmin.audit.result'),
        options: [
          { value: 'ok', label: 'OK' },
          { value: 'error', label: 'ERROR' },
        ],
      },
    ],
    [entries, t],
  )

  const columns: DataColumnDef<AuditRow>[] = React.useMemo(
    () => [
      {
        accessorKey: 'timestamp',
        header: t('databaseAdmin.audit.when'),
        sortable: true,
        className: 'w-44',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {new Date(row.original.timestamp).toLocaleString()}
          </span>
        ),
      },
      {
        accessorKey: 'actor',
        header: t('databaseAdmin.audit.actor'),
        sortable: true,
        cell: ({ row }) => <span className="block truncate">{row.original.actor}</span>,
      },
      {
        accessorKey: 'action',
        header: t('databaseAdmin.audit.action'),
        sortable: true,
        className: 'w-44',
        cell: ({ row }) => (
          <Badge variant="outline" className="font-mono text-xs">
            {row.original.action}
          </Badge>
        ),
      },
      {
        accessorKey: 'result',
        header: t('databaseAdmin.audit.result'),
        sortable: true,
        className: 'w-28',
        cell: ({ row }) =>
          row.original.result === 'ok' ? (
            <Badge variant="secondary" className="gap-1">
              <IconCheck className="h-3 w-3 text-success" /> OK
            </Badge>
          ) : (
            <Badge variant="destructive" className="gap-1">
              <IconAlertCircle className="h-3 w-3" /> ERROR
            </Badge>
          ),
      },
      {
        accessorKey: 'message',
        header: t('databaseAdmin.audit.details'),
        cell: ({ row }) => (
          <span className="block truncate text-xs text-muted-foreground">
            {row.original.message ?? '—'}
          </span>
        ),
      },
    ],
    [t],
  )

  return (
    <TablePage section title={title} description={description} count={entries.length}>
      <DataTable
        table={table}
        columns={columns}
        filters={filters}
        renderExpanded={renderDiff}
        exportFileName="database-audit.csv"
      />
    </TablePage>
  )
}

export function AuditTab() {
  const { t } = useTranslation()

  const heading = {
    title: t('databaseAdmin.audit.title'),
    description: t('databaseAdmin.audit.subtitle'),
  }

  return (
    <ClientOnly
      fallback={
        <TablePage section {...heading}>
          <TableSkeleton rows={6} />
        </TablePage>
      }
    >
      <AuditTable {...heading} />
    </ClientOnly>
  )
}
