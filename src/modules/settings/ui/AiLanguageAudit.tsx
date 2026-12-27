import { useLiveQuery } from '@tanstack/react-db'
import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ClientOnly } from '@tanstack/react-router'
import { format } from 'date-fns'
import { Activity, RefreshCw, Settings2 } from 'lucide-react'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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

const SEARCH_FIELDS = ['query', 'providerId', 'model', 'locale']
const DEFAULT_SORT = { column: 'timestamp', direction: 'desc' } as const

function AuditLogTable() {
  const { t } = useTranslation()
  const collection = auditCollection(useQueryClient())
  const table = useTableData<AuditRow>({
    collection,
    searchFields: SEARCH_FIELDS,
    defaultSort: DEFAULT_SORT,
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
        accessorKey: 'query',
        header: t('aiLanguageAudit.table.querySnippet'),
        cell: ({ row }) => (
          <div className="truncate text-xs text-muted-foreground" title={row.original.query}>
            {row.original.query}
          </div>
        ),
      },
    ],
    [t],
  )

  return (
    <DataTable
      table={table}
      columns={columns}
      filters={filters}
      exportFileName="ai-language-audit.csv"
      className="max-h-[28rem]"
    />
  )
}

interface AiLanguageAuditProps {
  className?: string
}

function tryFormatDate(iso: string) {
  try {
    return format(new Date(iso), 'MMM d, HH:mm:ss')
  } catch {
    return iso
  }
}

export function AiLanguageAudit({ className }: AiLanguageAuditProps) {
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

  return (
    <Card
      className={cn(
        'mt-8 overflow-hidden border-border/60 shadow-sm transition-all hover:shadow-md bg-card',
        className,
      )}
    >
      <CardHeader className="border-b bg-muted/40 pb-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 ring-1 ring-primary/20">
              <Activity className="h-5 w-5 text-primary" />
            </div>
            <div className="space-y-1">
              <CardTitle className="text-lg font-semibold tracking-tight">
                {t('aiLanguageAudit.title')}
              </CardTitle>
              <CardDescription className="text-sm text-muted-foreground">
                {t('aiLanguageAudit.description')}
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 rounded-lg border bg-background/50 px-3 py-1.5 shadow-sm backdrop-blur-sm">
              <Settings2 className="h-4 w-4 text-muted-foreground" />
              <Label
                htmlFor="force-locale"
                className="whitespace-nowrap text-xs font-medium text-muted-foreground"
              >
                {t('aiLanguageAudit.forceLanguage')}
              </Label>
              <Select
                value={settings?.forceLocale || 'auto'}
                onValueChange={(val) =>
                  mutation.mutate({ forceLocale: val === 'auto' ? undefined : val })
                }
              >
                <SelectTrigger
                  id="force-locale"
                  className="h-7 w-35 border-none bg-transparent px-2 text-xs font-medium focus:ring-0 hover:bg-muted/50 transition-colors"
                >
                  <SelectValue placeholder={t('common.auto', 'Auto')} />
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="auto">{t('common.autoOs', 'Auto (OS Detected)')}</SelectItem>
                  <SelectItem value="en">{t('common.langEnglish', 'English (en)')}</SelectItem>
                  <SelectItem value="es">{t('common.langSpanish', 'Spanish (es)')}</SelectItem>
                  <SelectItem value="dk">{t('common.langDanish', 'Danish (dk)')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-2 shadow-sm active:scale-95 transition-all"
              onClick={refresh}
              disabled={isRefetching}
            >
              <RefreshCw className={cn('h-3.5 w-3.5', isRefetching && 'animate-spin')} />
              <span className="sr-only sm:not-sr-only">
                {t('common.actions.refresh', 'Refresh')}
              </span>
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4">
        <ClientOnly fallback={<TableSkeleton rows={6} />}>
          <AuditLogTable />
        </ClientOnly>
      </CardContent>
    </Card>
  )
}
