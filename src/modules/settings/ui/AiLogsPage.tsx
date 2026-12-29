import { useLiveQuery } from '@tanstack/react-db'
import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ClientOnly } from '@tanstack/react-router'
import { format } from 'date-fns'
import { RefreshCw } from 'lucide-react'
import * as React from 'react'
import type { TFunction } from 'i18next'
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
import { intlLocale } from '@/shared/lib/i18n/locales'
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
import { fetchAudit } from '../api/ai-audit.api'
import { type AuditLog, formatSeconds } from '../model/ai-log'

type AuditRow = AuditLog & { id: string }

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
const FILTER_IDS = ['providerId', 'locale', 'status']
const STATUSES = ['ok', 'error', 'stopped'] as const

type Heading = Pick<React.ComponentProps<typeof TablePage>, 'title' | 'description'>

function AuditLogTable({
  heading,
  actions,
}: Readonly<{ heading: Heading; actions: React.ReactNode }>) {
  const { t, i18n } = useTranslation()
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
      {
        id: 'status',
        label: t('aiLanguageAudit.table.status'),
        options: STATUSES.map((value) => ({ value, label: t(`aiLanguageAudit.status.${value}`) })),
      },
    ]
  }, [logs, t])

  const columns: DataColumnDef<AuditRow>[] = React.useMemo(() => {
    const list: DataColumnDef<AuditRow>[] = [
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
          </div>
        ),
      },
    ]
    // What was asked and how it went come first; the rest is a scroll away.
    const [timestamp, locale, provider, user, query] = list
    return [
      timestamp!,
      query!,
      ...detailColumns(t, intlLocale(i18n.language)),
      provider!,
      user!,
      locale!,
    ]
  }, [i18n.language, t])

  return (
    <TablePage {...heading} count={logs.length} actions={actions}>
      <DataTable
        table={table}
        minWidth={1480}
        columns={columns}
        filters={filters}
        exportFileName="ai-language-audit.csv"
      />
    </TablePage>
  )
}

const NOT_RECORDED = <span className="text-muted-foreground">—</span>

/** How each question went, which entries from before it was recorded do not say. */
function detailColumns(t: TFunction, locale: string): DataColumnDef<AuditRow>[] {
  const number = new Intl.NumberFormat(locale)
  return [
    {
      accessorKey: 'status',
      header: t('aiLanguageAudit.table.status'),
      className: 'w-40',
      cell: ({ row: { original: log } }) =>
        log.status ? (
          <div className="space-y-0.5">
            <Badge variant={log.status === 'error' ? 'destructive' : 'secondary'}>
              {t(`aiLanguageAudit.status.${log.status}`)}
            </Badge>
            {log.error && (
              <div className="text-xs text-muted-foreground whitespace-normal">
                {t(`aiLanguageAudit.error.${log.error}`)}
              </div>
            )}
          </div>
        ) : (
          NOT_RECORDED
        ),
    },
    {
      accessorKey: 'durationMs',
      header: t('aiLanguageAudit.table.duration'),
      sortable: true,
      className: 'w-28',
      cell: ({ row: { original: log } }) =>
        log.durationMs === undefined ? (
          NOT_RECORDED
        ) : (
          <span className="text-xs tabular-nums">{formatSeconds(log.durationMs, locale)}</span>
        ),
    },
    {
      id: 'tokens',
      accessorFn: (log) =>
        log.promptTokens === undefined ? undefined : log.promptTokens + (log.completionTokens ?? 0),
      header: t('aiLanguageAudit.table.tokens'),
      className: 'w-36',
      cell: ({ row: { original: log } }) =>
        log.promptTokens === undefined ? (
          NOT_RECORDED
        ) : (
          <div className="text-xs tabular-nums">
            <div>{t('aiLanguageAudit.tokens.in', { value: number.format(log.promptTokens) })}</div>
            <div className="text-muted-foreground">
              {t('aiLanguageAudit.tokens.out', {
                value: number.format(log.completionTokens ?? 0),
              })}
            </div>
          </div>
        ),
    },
    {
      id: 'sources',
      accessorFn: (log) => log.sources?.join(', '),
      header: t('aiLanguageAudit.table.sources'),
      className: 'w-44',
      cell: ({ row: { original: log } }) =>
        log.sources?.length ? (
          <div className="flex flex-wrap gap-1">
            {[...new Set(log.sources.map(resourceOf))].map((name) => (
              <Badge key={name} variant="outline">
                {t(`settings.permissions.resources.${name}`, { defaultValue: name })}
              </Badge>
            ))}
          </div>
        ) : (
          NOT_RECORDED
        ),
    },
  ]
}

/** `chat:users.read` reads from `users`. */
const resourceOf = (permission: string) => permission.replace('chat:', '').split('.')[0]!

function tryFormatDate(iso: string) {
  try {
    return format(new Date(iso), 'MMM d, HH:mm:ss')
  } catch {
    return iso
  }
}

/** The page of the AI logs: every question, and how it went. */
export function AiLogsPage() {
  const { t } = useTranslation()
  const heading: Heading = {
    title: t('settings.nav.aiLogs'),
    description: t('aiLanguageAudit.description'),
  }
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
      <Button
        type="button"
        variant="outline"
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
        <TablePage {...heading} actions={actions}>
          <TableSkeleton rows={6} />
        </TablePage>
      }
    >
      <AuditLogTable heading={heading} actions={actions} />
    </ClientOnly>
  )
}
