import { IconCheck, IconPlayerPlay, IconRefresh, IconX } from '@tabler/icons-react'
import { useLiveQuery } from '@tanstack/react-db'
import { useQueryClient } from '@tanstack/react-query'
import { ClientOnly } from '@tanstack/react-router'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useCurrentUser } from '@/modules/users'
import { toast } from '@/shared/lib/toast'
import {
  type DataColumnDef,
  DataTable,
  TablePage,
  TableSkeleton,
  useTableData,
} from '@/shared/ui/tables'
import {
  useDbAdminStatus,
  useDbProfiles,
  useDryRunDbMigrations,
  useRunDbMigrations,
} from '../api/db-admin.queries'
import { type MigrationRow, migrationsCollection } from '../api/db-admin.tables'
import type { MigrationRunReport } from '../model/migration'

const SEARCH_FIELDS = ['file']
const DEFAULT_SORT = { column: 'file', direction: 'asc' } as const
const FILTER_IDS = ['state']

function MigrationsTable({ profileId }: Readonly<{ profileId: string | null }>) {
  const { t } = useTranslation()
  const table = useTableData<MigrationRow>({
    collection: migrationsCollection(useQueryClient(), profileId ?? ''),
    searchFields: SEARCH_FIELDS,
    defaultSort: DEFAULT_SORT,
    filterIds: FILTER_IDS,
  })

  const columns: DataColumnDef<MigrationRow>[] = React.useMemo(
    () => [
      {
        accessorKey: 'file',
        header: t('databaseAdmin.migrations.file'),
        sortable: true,
        className: 'w-[40%]',
        cell: ({ row }) => (
          <span className="block truncate font-mono text-xs">{row.original.file}</span>
        ),
      },
      {
        accessorKey: 'state',
        header: t('databaseAdmin.migrations.status'),
        sortable: true,
        cell: ({ row }) =>
          row.original.applied ? (
            <Badge variant="secondary" className="gap-1">
              <IconCheck className="h-3 w-3" />
              {t('databaseAdmin.migrations.applied')}
            </Badge>
          ) : (
            <Badge variant="default">{t('databaseAdmin.migrations.pending')}</Badge>
          ),
      },
      {
        accessorKey: 'appliedAt',
        header: t('databaseAdmin.migrations.appliedAt'),
        sortable: true,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.appliedAt ? new Date(row.original.appliedAt).toLocaleString() : '—'}
          </span>
        ),
      },
    ],
    [t],
  )

  const filters = React.useMemo(
    () => [
      {
        id: 'state',
        label: t('databaseAdmin.migrations.status'),
        options: [
          { value: 'applied', label: t('databaseAdmin.migrations.applied') },
          { value: 'pending', label: t('databaseAdmin.migrations.pending') },
        ],
      },
    ],
    [t],
  )

  return (
    <DataTable table={table} columns={columns} filters={filters} exportFileName="migrations.csv" />
  )
}

/** Counts and actions read the same collection as the table. */
function useMigrationCounts(profileId: string | null) {
  const collection = migrationsCollection(useQueryClient(), profileId ?? '')
  const { data } = useLiveQuery({
    queryKey: ['migration-counts', profileId],
    query: (q) => q.from({ migration: collection }),
  })
  const pending = data.filter((migration) => !migration.applied).length
  return {
    pending,
    applied: data.length - pending,
    refresh: () => void collection.utils.refetch(),
  }
}

type Heading = { title: string; description: string; target: React.ReactNode }

function MigrationsPanel({
  profileId,
  label,
  title,
  description,
  target,
}: Readonly<{ profileId: string | null; label: string } & Heading>) {
  const { t } = useTranslation()
  const { pending, applied, refresh } = useMigrationCounts(profileId)
  const mayRun = useCurrentUser().can('database.run_migrations')
  const dryRun = useDryRunDbMigrations()
  const runMutation = useRunDbMigrations()
  const [report, setReport] = React.useState<MigrationRunReport | null>(null)

  const handleDryRun = async () => {
    const result = await dryRun.mutateAsync(profileId)
    setReport(result)
    if (result.error) {
      toast.error(t('databaseAdmin.migrations.dryRunFail'), { description: result.error })
    } else {
      toast.success(t('databaseAdmin.migrations.dryRunOk', { n: result.files.length }))
    }
  }

  const handleRun = () => {
    toast.warning(t('databaseAdmin.migrations.confirmTitle', { label }), {
      description: t('databaseAdmin.migrations.confirmBody'),
      action: {
        label: t('databaseAdmin.actions.apply'),
        onClick: async () => {
          const result = await runMutation.mutateAsync(profileId)
          setReport(result)
          refresh()
        },
      },
      duration: 15000,
    })
  }

  return (
    <TablePage
      section
      title={title}
      // The totals sit under the description: beside the buttons they push them onto two rows.
      description={
        <>
          {description}
          <span className="mt-2 flex gap-2">
            <Badge variant="secondary" className="px-3 py-1 text-xs">
              {t('databaseAdmin.migrations.applied')}: {applied}
            </Badge>
            <Badge variant={pending > 0 ? 'default' : 'secondary'} className="px-3 py-1 text-xs">
              {t('databaseAdmin.migrations.pending')}: {pending}
            </Badge>
          </span>
        </>
      }
      count={applied + pending}
      actions={
        <>
          {target}
          <Button
            variant="outline"
            size="icon"
            aria-label={t('common.actions.refresh')}
            title={t('common.actions.refresh')}
            onClick={refresh}
          >
            <IconRefresh className="h-4 w-4" />
          </Button>
          {mayRun && (
            <>
              <Button
                variant="outline"
                onClick={handleDryRun}
                disabled={dryRun.isPending || !pending}
              >
                {dryRun.isPending
                  ? t('databaseAdmin.actions.testing')
                  : t('databaseAdmin.actions.dryRun')}
              </Button>
              <Button
                onClick={handleRun}
                disabled={runMutation.isPending || !pending}
                className="gap-2"
              >
                <IconPlayerPlay className="h-4 w-4" />
                {runMutation.isPending
                  ? t('databaseAdmin.actions.applying')
                  : t('databaseAdmin.actions.apply')}
              </Button>
            </>
          )}
        </>
      }
    >
      <MigrationsTable profileId={profileId} />
      {report ? (
        <div className="max-h-64 shrink-0 overflow-y-auto">
          <MigrationReportCard report={report} />
        </div>
      ) : null}
    </TablePage>
  )
}

export function MigrationsTab() {
  const { t } = useTranslation()
  const { data: profiles } = useDbProfiles()
  const { data: status } = useDbAdminStatus()
  const [target, setTarget] = React.useState<string>('__env__')

  const profileId = target === '__env__' ? null : target
  const label =
    target === '__env__'
      ? t('databaseAdmin.envProfile')
      : (profiles?.find((p) => p.id === target)?.label ?? target)

  const targetOptions = [
    {
      value: '__env__',
      label: `${t('databaseAdmin.envProfile')}${status?.activeProfileId ? '' : ' (active)'}`,
    },
    ...(profiles ?? []).map((p) => ({
      value: p.id,
      label: `${p.label}${p.id === status?.activeProfileId ? ' (active)' : ''}`,
    })),
  ]

  const heading: Heading = {
    title: t('databaseAdmin.migrations.title'),
    description: t('databaseAdmin.migrations.subtitle'),
    target: (
      <Select
        items={targetOptions}
        value={target}
        onValueChange={(next) => next && setTarget(next)}
      >
        <SelectTrigger
          className="w-auto min-w-56"
          aria-label={t('databaseAdmin.migrations.target')}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {targetOptions.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ),
  }

  return (
    <ClientOnly
      fallback={
        <TablePage section title={heading.title} description={heading.description}>
          <TableSkeleton rows={6} />
        </TablePage>
      }
    >
      {/* Keyed so that changing the target starts from a clean table and report. */}
      <MigrationsPanel key={target} profileId={profileId} label={label} {...heading} />
    </ClientOnly>
  )
}

interface MigrationReportCardProps {
  report: MigrationRunReport
}

function MigrationReportCard({ report }: Readonly<MigrationReportCardProps>) {
  const { t } = useTranslation()
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          {report.error ? (
            <IconX className="h-4 w-4 text-destructive" />
          ) : (
            <IconCheck className="h-4 w-4 text-success" />
          )}
          {report.dryRun
            ? t('databaseAdmin.migrations.report.dryRun', 'Dry-run report')
            : t('databaseAdmin.migrations.report.applied', 'Run report')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {report.error ? <p className="text-destructive">{report.error}</p> : null}
        {report.files.map((f) => (
          <div key={f.file} className="rounded border p-2">
            <div className="font-mono text-xs flex items-center gap-2">
              <span>{f.file}</span>
              {f.appliedNow ? (
                <Badge variant="secondary">applied</Badge>
              ) : (
                <Badge variant="default">planned</Badge>
              )}
            </div>
            <ul className="mt-1 text-xs space-y-0.5">
              {f.statements.map((s) => (
                <li key={s.index} className="flex gap-2">
                  <span className={s.ok ? 'text-success' : 'text-destructive'}>
                    {s.ok ? 'ok' : 'fail'}
                  </span>
                  <span className="text-muted-foreground">{s.durationMs}ms</span>
                  <span className="font-mono truncate">{s.sqlPreview}</span>
                </li>
              ))}
            </ul>
            {f.error ? <p className="text-destructive text-xs mt-1">{f.error}</p> : null}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
