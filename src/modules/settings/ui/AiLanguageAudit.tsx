import { useLiveQuery } from '@tanstack/react-db'
import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ClientOnly } from '@tanstack/react-router'
import { format } from 'date-fns'
import { RefreshCw } from 'lucide-react'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/shared/lib/utils'
import {
  type DataColumnDef,
  DataTable,
  TablePage,
  TableSkeleton,
  createLocalCollection,
  perQueryClient,
  useTableData,
} from '@/shared/ui/tables'

interface AuditLog {
  timestamp: string
  locale: string
  query: string
  providerId: string
  model: string
  user?: string
  sources?: string[]
}

type AuditRow = AuditLog & { id: string }

async function fetchAudit(): Promise<{ logs: AuditLog[]; settings: { forceLocale?: string } }> {
  const res = await fetch('/api/ai/audit')
  if (!res.ok) throw new Error(`/api/ai/audit responded ${res.status}`)
  const json = await res.json()
  return Array.isArray(json) ? { logs: json, settings: {} } : json
}

const auditCollection = perQueryClient((queryClient: QueryClient) =>
  createLocalCollection<AuditRow>({
    queryClient,
    queryKey: ['ai-audit', 'table'],
    refetchInterval: 5000,
    // The log is append-only, so time plus position identifies an entry.
    fetchRows: async () =>
      (await fetchAudit()).logs.map((log, index) => ({ ...log, id: `${log.timestamp}:${index}` })),
  }),
)

const SEARCH_FIELDS = ['query', 'providerId', 'model', 'locale', 'user']
const DEFAULT_SORT = { column: 'timestamp', direction: 'desc' } as const
const FILTER_IDS = ['providerId', 'locale']

function AuditLogTable({ actions }: Readonly<{ actions: React.ReactNode }>) {
  const { t } = useTranslation()
  const collection = auditCollection(useQueryClient())
  const table = useTableData<AuditRow>({
    collection,
    searchFields: SEARCH_FIELDS,
    defaultSort: DEFAULT_SORT,
    filterIds: FILTER_IDS,
  })
  const { data: logs } = useLiveQuery((q) => q.from({ log: collection }))

  const filters = React.useMemo(() => {
    const options = (values: string[]) =>
      [...new Set(values.filter(Boolean))].sort().map((value) => ({ value, label: value }))
    return [
      {
        id: 'providerId',
        label: t('aiLanguageAudit.filters.provider'),
        options: options(logs.map((log) => log.providerId)),
      },
      {
        id: 'locale',
        label: t('aiLanguageAudit.filters.locale'),
        options: options(logs.map((log) => log.locale)),
      },
    ]
  }, [logs, t])

  const columns: DataColumnDef<AuditRow>[] = React.useMemo(
    () => [
      {
        accessorKey: 'timestamp',
        header: t('aiLanguageAudit.table.timestamp'),
        sortable: true,
        className: 'w-40',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {tryFormatDate(row.original.timestamp)}
          </span>
        ),
      },
      {
        accessorKey: 'locale',
        header: t('aiLanguageAudit.table.locale'),
        sortable: true,
        className: 'w-24',
        cell: ({ row }) => (
          <Badge variant="secondary" className="font-mono text-[10px] uppercase tracking-wider">
            {row.original.locale}
          </Badge>
        ),
      },
      {
        accessorKey: 'providerId',
        header: t('aiLanguageAudit.table.provider'),
        sortable: true,
        className: 'w-36',
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5 text-xs">
            <span className="truncate font-medium text-foreground">{row.original.providerId}</span>
            <span className="truncate text-[10px] text-muted-foreground font-mono">
              {row.original.model}
            </span>
          </div>
        ),
      },
      {
        accessorKey: 'user',
        header: t('aiLanguageAudit.table.user'),
        sortable: true,
        className: 'w-44',
        cell: ({ row }) => (
          <div className="truncate text-xs" title={row.original.user}>
            {row.original.user}
          </div>
        ),
      },
      {
        accessorKey: 'query',
        header: t('aiLanguageAudit.table.querySnippet'),
        cell: ({ row }) => (
          <div className="text-muted-foreground text-xs">
            <div className="truncate" title={row.original.query}>
              {row.original.query}
            </div>
            {row.original.sources?.length ? (
              <div className="truncate font-mono text-[10px]">
                {row.original.sources.join(', ')}
              </div>
            ) : null}
          </div>
        ),
      },
    ],
    [t],
  )

  return (
    <TablePage
      title={t('aiLanguageAudit.title')}
      description={t('aiLanguageAudit.description')}
      count={logs.length}
      actions={actions}
    >
      <DataTable
        table={table}
        columns={columns}
        filters={filters}
        exportFileName="ai-language-audit.csv"
      />
    </TablePage>
  )
}

function tryFormatDate(iso: string) {
  try {
    return format(new Date(iso), 'MMM d, HH:mm:ss')
  } catch {
    return iso
  }
}

export function AiLanguageAudit() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { data, refetch, isRefetching } = useQuery({
    queryKey: ['ai-audit', 'settings'],
    queryFn: async () => (await fetchAudit()).settings,
  })
  const settings = data

  const refresh = () => {
    void refetch()
    void auditCollection(queryClient).utils.refetch()
  }

  const mutation = useMutation({
    mutationFn: async (newSettings: { forceLocale?: string }) => {
      await fetch('/api/ai/audit', {
        method: 'POST',
        body: JSON.stringify(newSettings),
        headers: { 'Content-Type': 'application/json' },
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-audit'] })
    },
  })

  const localeOptions = [
    { value: 'auto', label: t('common.autoOs', 'Auto (OS Detected)') },
    { value: 'en', label: t('common.langEnglish', 'English (en)') },
    { value: 'es', label: t('common.langSpanish', 'Spanish (es)') },
    { value: 'dk', label: t('common.langDanish', 'Danish (dk)') },
  ]

  const actions = (
    <>
      <Label htmlFor="force-locale" className="whitespace-nowrap text-xs text-muted-foreground">
        {t('aiLanguageAudit.forceLanguage')}
      </Label>
      <Select
        items={localeOptions}
        value={settings?.forceLocale || 'auto'}
        onValueChange={(val) =>
          val && mutation.mutate({ forceLocale: val === 'auto' ? undefined : val })
        }
      >
        <SelectTrigger id="force-locale" className="w-auto min-w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {localeOptions.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {/* `type="button"`: the Logs tab sits inside the AI configuration form. */}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-2"
        onClick={refresh}
        disabled={isRefetching}
      >
        <RefreshCw className={cn('h-4 w-4', isRefetching && 'animate-spin')} />
        {t('common.actions.refresh', 'Refresh')}
      </Button>
    </>
  )

  return (
    <ClientOnly
      fallback={
        <TablePage
          title={t('aiLanguageAudit.title')}
          description={t('aiLanguageAudit.description')}
          actions={actions}
        >
          <TableSkeleton rows={6} />
        </TablePage>
      }
    >
      <AuditLogTable actions={actions} />
    </ClientOnly>
  )
}
