import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { ClientOnly, Link } from '@tanstack/react-router'
import { AlertTriangle, Mail, MailOpen, MailPlus, RefreshCcw, ScrollText } from 'lucide-react'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '@/modules/users'
import {
  Badge,
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Alert,
  AlertTitle,
  AlertDescription,
  Separator,
} from '@/components/ui'
import { formatCount } from '@/shared/lib/table/query'
import { toast } from '@/shared/lib/toast'
import {
  type DataColumnDef,
  DataTable,
  RowActions,
  TablePage,
  TableSkeleton,
  useTableData,
  useTableTotal,
} from '@/shared/ui/tables'
import { contactMessageKeys } from '../api/contact-messages.queries'
import {
  type ContactMessageRow,
  contactMessagesCollection,
  contactMessagesSource,
} from '../api/contact-messages.table'
import type { ContactMessage } from '../model/types'
import { buttonVariants } from '@/components/ui/button-variants'
import { cn } from '@/shared/lib/utils'

// The detail panel now acts on the message, so it needs its id and read state.
type SelectedMessage = Pick<
  ContactMessage,
  'id' | 'email' | 'projectType' | 'createdAt' | 'message' | 'status'
>

const SEARCH_FIELDS = ['email', 'message']
const FILTER_IDS = ['status', 'projectType']
const DEFAULT_SORT = { column: 'createdAt', direction: 'desc' } as const

function ContactMessagesTable({
  onOpen,
  onMarkRead,
}: {
  onOpen: (message: SelectedMessage) => void
  onMarkRead: (id: string, read: boolean) => void
}) {
  const { t } = useTranslation()
  const { can } = useCurrentUser()
  const table = useTableData<ContactMessageRow>({
    collection: contactMessagesCollection(useQueryClient()),
    searchFields: SEARCH_FIELDS,
    defaultSort: DEFAULT_SORT,
    filterIds: FILTER_IDS,
    remote: contactMessagesSource,
  })

  const columns: DataColumnDef<ContactMessageRow>[] = React.useMemo(
    () => [
      {
        accessorKey: 'email',
        header: t('contactMessages.table.email'),
        sortable: true,
        className: 'w-[22%]',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate font-medium text-foreground">{row.original.email}</span>
          </div>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: t('contactMessages.table.createdAt'),
        sortable: true,
        className: 'w-44',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground font-mono">
            {new Date(row.original.createdAt).toLocaleString()}
          </span>
        ),
      },
      {
        accessorKey: 'projectType',
        header: t('contactMessages.table.projectType'),
        sortable: true,
        className: 'w-36',
        cell: ({ row }) => <span className="capitalize">{row.original.projectType}</span>,
      },
      {
        accessorKey: 'message',
        header: t('contactMessages.table.message'),
        cell: ({ row }) => (
          <p className="line-clamp-2 text-muted-foreground">
            {row.original.message || t('contactMessages.table.emptyMessage')}
          </p>
        ),
      },
      {
        accessorKey: 'status',
        header: t('contactMessages.table.status'),
        sortable: true,
        className: 'w-28',
        cell: ({ row }) => (
          <Badge variant={row.original.status === 'new' ? 'default' : 'outline'}>
            {row.original.status === 'new'
              ? t('contactMessages.filters.statusNew')
              : t('contactMessages.filters.statusRead')}
          </Badge>
        ),
      },
      {
        id: 'actions',
        header: () => <div className="text-right">{t('contactMessages.table.actions')}</div>,
        className: 'w-28',
        enableHiding: false,
        cell: ({ row }) => {
          const unread = row.original.status === 'new'
          return (
            <RowActions
              actions={[
                {
                  label: t('contactMessages.actions.readFull'),
                  icon: ScrollText,
                  onClick: () => onOpen(row.original),
                },
                {
                  label: unread
                    ? t('contactMessages.actions.markRead')
                    : t('contactMessages.actions.markNew'),
                  icon: unread ? MailOpen : MailPlus,
                  onClick: () => onMarkRead(row.original.id, unread),
                },
              ]}
            />
          )
        },
      },
    ],
    [t, onOpen, onMarkRead],
  )

  const filters = React.useMemo(
    () => [
      {
        id: 'status',
        label: t('contactMessages.filters.status'),
        options: [
          { label: t('contactMessages.filters.statusNew'), value: 'new' },
          { label: t('contactMessages.filters.statusRead'), value: 'read' },
        ],
      },
      {
        id: 'projectType',
        label: t('contactMessages.table.projectType'),
        options: [
          { label: 'SaaS', value: 'saas' },
          { label: 'Landing', value: 'landing' },
          { label: 'Webapp', value: 'webapp' },
        ],
      },
    ],
    [t],
  )

  return (
    <DataTable
      table={table}
      columns={columns}
      filters={filters}
      exportFileName={can('contact_messages.export') ? 'contact-messages.csv' : undefined}
    />
  )
}

export function ContactMessagesPage() {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [selectedMessage, setSelectedMessage] = React.useState<SelectedMessage | null>(null)

  const { data, error, isError } = useTableTotal(contactMessagesSource)
  const isFetching = useIsFetching({ queryKey: contactMessageKeys.all }) > 0

  const isForbiddenError = React.useMemo(() => {
    if (!error) return false
    let message: string
    if (error instanceof Error) {
      message = error.message
    } else if (typeof error === 'string') {
      message = error
    } else {
      message = JSON.stringify(error)
    }
    return /forbidden|unauthorized|401|403/i.test(message)
  }, [error])

  // Optimistic: the row changes now and reverts if the server refuses.
  const handleMarkRead = React.useCallback(
    (id: string, read: boolean) => {
      const status = read ? 'read' : 'new'
      contactMessagesCollection(queryClient)
        .update(id, (draft) => {
          draft.status = status
        })
        .isPersisted.promise.then(() =>
          toast.success(
            read
              ? t('contactMessages.messages.markReadSuccess')
              : t('contactMessages.messages.markNewSuccess'),
          ),
        )
        .catch((err: unknown) =>
          toast.error(t('contactMessages.messages.markError'), {
            description: err instanceof Error ? err.message : t('common.unknownError'),
          }),
        )
      setSelectedMessage((current) => (current?.id === id ? { ...current, status } : current))
    },
    [queryClient, t],
  )

  if (isError) {
    return (
      <div className="mx-auto max-w-2xl pt-10 px-4">
        <Alert variant="destructive" className="p-6 rounded-2xl flex flex-col gap-4 relative">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <AlertTitle className="text-base font-semibold">
                {isForbiddenError ? t('common.error.title') : t('contactMessages.error.title')}
              </AlertTitle>
              <AlertDescription className="text-sm">
                {isForbiddenError
                  ? t('common.noPermission')
                  : t('contactMessages.error.description')}
              </AlertDescription>
            </div>
          </div>

          <Separator className="bg-destructive/20 my-2" />

          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-destructive/80">
              {t('contactMessages.error.title', 'What you can do')}
            </h4>
            <ul className="list-disc pl-5 text-xs space-y-1 opacity-90 leading-relaxed text-destructive/95">
              <li>
                {t(
                  'contactMessages.error.item1',
                  'Make sure you have the correct permissions (administrator role required).',
                )}
              </li>
              <li>
                {t(
                  'contactMessages.error.item2',
                  'Make sure you are authenticated in the workspace.',
                )}
              </li>
              <li>
                {t(
                  'contactMessages.error.item3',
                  'Consult the technical guide on role management.',
                )}
              </li>
            </ul>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Link
              to="/dashboard"
              className={cn(
                buttonVariants({ variant: 'outline' }),
                'border-destructive/30 text-destructive hover:bg-destructive/10',
              )}
            >
              {t('contactMessages.backToDashboard', 'Back to Dashboard')}
            </Link>
            <Link
              to="/starter/architecture"
              className={cn(
                buttonVariants({ variant: 'link' }),
                'text-destructive font-medium text-xs',
              )}
            >
              {t('contactMessages.error.architectureLink', 'Architecture & Roles Manual →')}
            </Link>
          </div>
        </Alert>
      </div>
    )
  }

  return (
    <TablePage
      title={t('contactMessages.title')}
      count={data?.totalCount}
      description={t('contactMessages.subtitle')}
      actions={
        <>
          <Badge variant="secondary" className="px-3 py-1 text-xs">
            {t('contactMessages.unreadBadge', {
              count: formatCount(data?.unreadCount ?? 0, i18n.language),
            })}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            disabled={isFetching}
            onClick={() => queryClient.refetchQueries({ queryKey: contactMessageKeys.all })}
            className="gap-2"
          >
            <RefreshCcw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            {t('contactMessages.actions.refresh')}
          </Button>
        </>
      }
    >
      <ClientOnly fallback={<TableSkeleton rows={6} />}>
        <ContactMessagesTable onOpen={setSelectedMessage} onMarkRead={handleMarkRead} />
      </ClientOnly>

      <Sheet
        open={Boolean(selectedMessage)}
        onOpenChange={(open) => !open && setSelectedMessage(null)}
      >
        <SheetContent className="w-full sm:max-w-2xl p-0">
          <SheetHeader className="space-y-2 border-b px-6 pb-4 pt-6 text-left">
            <SheetTitle>{t('contactMessages.sheet.title')}</SheetTitle>
            <SheetDescription>{t('contactMessages.sheet.description')}</SheetDescription>
          </SheetHeader>

          {selectedMessage && (
            <div className="px-6 pb-6 pt-5">
              <div className="space-y-3 border-b pb-4">
                <div className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  <p>
                    <span className="mr-2 text-muted-foreground">
                      {t('contactMessages.table.email')}:
                    </span>
                    <a
                      href={`mailto:${selectedMessage.email}`}
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {selectedMessage.email}
                    </a>
                  </p>
                  <p>
                    <span className="mr-2 text-muted-foreground">
                      {t('contactMessages.table.createdAt')}:
                    </span>
                    <span className="text-foreground">
                      {new Date(selectedMessage.createdAt).toLocaleString()}
                    </span>
                  </p>
                  <p className="sm:col-span-2">
                    <span className="mr-2 text-muted-foreground">
                      {t('contactMessages.table.projectType')}:
                    </span>
                    <span className="capitalize text-foreground">
                      {selectedMessage.projectType}
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-5 max-h-[52vh] overflow-y-auto pr-2">
                <p className="whitespace-pre-wrap wrap-break-word text-[15px] leading-8 text-foreground">
                  {selectedMessage.message || t('contactMessages.table.emptyMessage')}
                </p>
              </div>

              {/* The inbox's verbs. Without these the panel opened, showed the
                  message, and dead-ended — the core task had no exit. */}
              <div className="mt-6 flex flex-wrap gap-2 border-t pt-4">
                <Button
                  variant={selectedMessage.status === 'new' ? 'default' : 'outline'}
                  onClick={() =>
                    handleMarkRead(selectedMessage.id, selectedMessage.status === 'new')
                  }
                >
                  {selectedMessage.status === 'new'
                    ? t('contactMessages.actions.markRead')
                    : t('contactMessages.actions.markNew')}
                </Button>
                <a
                  href={`mailto:${selectedMessage.email}`}
                  className={buttonVariants({ variant: 'outline' })}
                >
                  {t('contactMessages.actions.reply')}
                </a>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </TablePage>
  )
}
