import {
  IconCheck,
  IconCircleDashedCheck,
  IconEdit,
  IconPlus,
  IconPlugConnected,
  IconTrash,
} from '@tabler/icons-react'
import { useLiveQuery } from '@tanstack/react-db'
import { useQueryClient } from '@tanstack/react-query'
import { ClientOnly } from '@tanstack/react-router'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CrudSheetBody, CrudSheetContent, CrudSheetHeader } from '@/components/ui/crud-sheet'
import { Sheet } from '@/components/ui/sheet'
import { useCurrentUser } from '@/modules/users'
import { toast } from '@/shared/lib/toast'
import {
  type DataColumnDef,
  DataTable,
  RowActions,
  TablePage,
  TableSkeleton,
  useTableData,
} from '@/shared/ui/tables'
import {
  useActivateDbProfile,
  useDbAdminStatus,
  useTestDbConnection,
} from '../api/db-admin.queries'
import { type ProfileRow, profilesCollection } from '../api/db-admin.tables'
import type { DbProfile } from '../model/profile'
import { ProfileFormSheet } from './ProfileFormSheet'

interface ProfilesTabProps {
  encryptionAvailable: boolean
}

function renderTestResult(profile: DbProfile, label: string) {
  if (profile.lastTestResult === 'ok') {
    return (
      <Badge variant="secondary" className="gap-1">
        <IconCheck className="h-3 w-3 text-success" /> OK
      </Badge>
    )
  }
  if (profile.lastTestResult === 'error') {
    return <Badge variant="destructive">FAIL</Badge>
  }
  return <span className="text-muted-foreground">{label}</span>
}

type TableHeading = Pick<
  React.ComponentProps<typeof TablePage>,
  'title' | 'description' | 'actions'
>

const SEARCH_FIELDS = ['label', 'name', 'target']
const DEFAULT_SORT = { column: 'label', direction: 'asc' } as const

function ProfilesTable({
  activeId,
  encryptionAvailable,
  onActivate,
  onTest,
  onEdit,
  onDelete,
  header,
}: Readonly<{
  header: TableHeading
  activeId: string | null
  encryptionAvailable: boolean
  onActivate: (profile: DbProfile) => void
  onTest: (profile: DbProfile) => void
  onEdit: (profile: DbProfile) => void
  onDelete: (profile: DbProfile) => void
}>) {
  const { t } = useTranslation()
  const mayManage = useCurrentUser().can('database.manage_connections')
  const collection = profilesCollection(useQueryClient())
  const { data: profiles } = useLiveQuery((q) => q.from({ profile: collection }))
  const table = useTableData<ProfileRow>({
    collection,
    searchFields: SEARCH_FIELDS,
    defaultSort: DEFAULT_SORT,
  })

  const columns = React.useMemo(() => {
    const all: DataColumnDef<ProfileRow>[] = [
      {
        accessorKey: 'label',
        header: t('databaseAdmin.fields.label'),
        sortable: true,
        className: 'w-[22%]',
        cell: ({ row }) => (
          <div>
            <div className="flex items-center gap-2">
              <span className="truncate font-medium">{row.original.label}</span>
              {row.original.id === activeId ? (
                <Badge variant="default" className="gap-1">
                  <IconCircleDashedCheck className="h-3 w-3" />
                  {t('databaseAdmin.status.active')}
                </Badge>
              ) : null}
            </div>
            <div className="truncate text-xs text-muted-foreground">{row.original.name}</div>
          </div>
        ),
      },
      {
        accessorKey: 'target',
        header: t('databaseAdmin.fields.target'),
        sortable: true,
        cell: ({ row }) => (
          <span
            title={row.original.target}
            className="line-clamp-2 whitespace-normal break-all text-xs text-muted-foreground"
          >
            {row.original.target}
          </span>
        ),
      },
      {
        accessorKey: 'lastTestedAt',
        header: t('databaseAdmin.fields.lastTest'),
        sortable: true,
        className: 'w-44',
        cell: ({ row }) => (
          <div>
            {renderTestResult(row.original, '—')}
            {row.original.lastTestedAt ? (
              <div className="text-xs text-muted-foreground">
                {new Date(row.original.lastTestedAt).toLocaleString()}
              </div>
            ) : null}
          </div>
        ),
      },
      {
        id: 'actions',
        header: () => <div className="text-right">{t('common.actions.label')}</div>,
        className: 'w-48',
        enableHiding: false,
        cell: ({ row }) => {
          const profile = row.original
          const isActive = profile.id === activeId
          return (
            <RowActions
              actions={[
                {
                  label: t('databaseAdmin.actions.test'),
                  icon: IconPlugConnected,
                  onClick: () => onTest(profile),
                },
                {
                  label: t('databaseAdmin.actions.activate'),
                  icon: IconCircleDashedCheck,
                  disabled: isActive,
                  onClick: () => onActivate(profile),
                },
                {
                  label: t('common.edit'),
                  icon: IconEdit,
                  disabled: !encryptionAvailable,
                  onClick: () => onEdit(profile),
                },
                {
                  label: t('common.delete'),
                  icon: IconTrash,
                  destructive: true,
                  disabled: isActive,
                  onClick: () => onDelete(profile),
                },
              ]}
            />
          )
        },
      },
    ]
    return mayManage ? all : all.filter((column) => column.id !== 'actions')
  }, [t, mayManage, activeId, encryptionAvailable, onActivate, onTest, onEdit, onDelete])

  return (
    <TablePage section {...header} count={profiles.length}>
      <DataTable table={table} columns={columns} exportFileName="database-profiles.csv" />
    </TablePage>
  )
}

export function ProfilesTab({ encryptionAvailable }: Readonly<ProfilesTabProps>) {
  const { t } = useTranslation()
  const mayManage = useCurrentUser().can('database.manage_connections')
  const queryClient = useQueryClient()
  const { data: status } = useDbAdminStatus()
  const [isCreateOpen, setIsCreateOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<DbProfile | null>(null)

  const activateMutation = useActivateDbProfile()
  const testMutation = useTestDbConnection()

  const handleDelete = (profile: DbProfile) => {
    toast.error(t('databaseAdmin.confirm.deleteTitle', 'Delete this profile?'), {
      description: t(
        'databaseAdmin.confirm.deleteBody',
        'This permanently removes the saved profile.',
      ),
      action: {
        label: t('common.delete'),
        // Optimistic: the row goes now and comes back if the server refuses.
        onClick: () =>
          profilesCollection(queryClient)
            .delete(profile.id)
            .isPersisted.promise.then(() => toast.success(t('databaseAdmin.profiles.deleted')))
            .catch((error: unknown) =>
              toast.error(error instanceof Error ? error.message : t('common.unknownError')),
            ),
      },
      duration: 10000,
    })
  }

  const handleTest = async (profile: DbProfile) => {
    const result = await testMutation.mutateAsync({ profileId: profile.id })
    if (result.ok) {
      toast.success(
        t('databaseAdmin.test.success', 'Connection OK ({{ms}}ms)', { ms: result.latencyMs }),
        { description: result.serverVersion ?? undefined },
      )
    } else {
      toast.error(t('databaseAdmin.test.failed', 'Connection failed'), {
        description: result.error ?? undefined,
      })
    }
  }

  const handleActivate = (profile: DbProfile | null) => {
    const id = profile?.id ?? null
    const label = profile ? profile.label : t('databaseAdmin.envProfile', '.env DATABASE_URL')
    toast.warning(t('databaseAdmin.confirm.activateTitle', 'Hot-swap database connection?'), {
      description: t(
        'databaseAdmin.confirm.activateBody',
        'All in-flight queries will use the new connection. Active = {{label}}',
        { label },
      ),
      action: {
        label: t('common.confirm'),
        onClick: () => activateMutation.mutate(id),
      },
      duration: 12000,
    })
  }

  const activeId = status?.activeProfileId ?? null

  const header: TableHeading = {
    title: t('databaseAdmin.profiles.title', 'Connection profiles'),
    description: t(
      'databaseAdmin.profiles.subtitle',
      'Define alternative databases. Activate one to hot-swap without restarting.',
    ),
    actions: mayManage && (
      <>
        {activeId ? (
          <Button variant="outline" onClick={() => handleActivate(null)}>
            {t('databaseAdmin.actions.revertToEnv', 'Revert to .env')}
          </Button>
        ) : null}
        <Button
          onClick={() => setIsCreateOpen(true)}
          disabled={!encryptionAvailable}
          className="gap-2"
        >
          <IconPlus className="h-4 w-4" />
          {t('databaseAdmin.actions.newProfile', 'New profile')}
        </Button>
      </>
    ),
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ClientOnly
        fallback={
          <TablePage section {...header}>
            <TableSkeleton rows={4} />
          </TablePage>
        }
      >
        <ProfilesTable
          header={header}
          activeId={activeId}
          encryptionAvailable={encryptionAvailable}
          onActivate={handleActivate}
          onTest={handleTest}
          onEdit={setEditing}
          onDelete={handleDelete}
        />
      </ClientOnly>

      <Sheet open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <CrudSheetContent className="bg-background/95 shadow-2xl backdrop-blur-xl sm:max-w-2xl">
          <CrudSheetHeader
            title={t('databaseAdmin.sheet.createTitle', 'New connection profile')}
            description={t(
              'databaseAdmin.sheet.createDescription',
              'Add a Supabase / external Postgres profile. Test it before activating.',
            )}
            onClose={() => setIsCreateOpen(false)}
            showPing={false}
          />
          <CrudSheetBody className="p-6">
            <ProfileFormSheet
              mode="create"
              onDone={() => setIsCreateOpen(false)}
              onCancel={() => setIsCreateOpen(false)}
            />
          </CrudSheetBody>
        </CrudSheetContent>
      </Sheet>

      <Sheet open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <CrudSheetContent className="bg-background/95 shadow-2xl backdrop-blur-xl sm:max-w-2xl">
          <CrudSheetHeader
            title={t('databaseAdmin.sheet.editTitle', 'Edit profile')}
            description={t(
              'databaseAdmin.sheet.editDescription',
              'Update connection details. Password stays unchanged unless you type a new one.',
            )}
            onClose={() => setEditing(null)}
            showPing={false}
          />
          <CrudSheetBody className="p-6">
            {editing && (
              <ProfileFormSheet
                mode="edit"
                profile={editing}
                onDone={() => setEditing(null)}
                onCancel={() => setEditing(null)}
              />
            )}
          </CrudSheetBody>
        </CrudSheetContent>
      </Sheet>
    </div>
  )
}
