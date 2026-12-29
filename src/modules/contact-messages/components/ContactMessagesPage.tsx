import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { ClientOnly, Link } from '@tanstack/react-router'
import { AlertTriangle, Download, RefreshCcw } from 'lucide-react'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '@/modules/users'
import { Badge, Button, Alert, AlertTitle, AlertDescription, Separator } from '@/components/ui'
import { formatCount } from '@/shared/lib/table/query'
import {
  downloadUrl,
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
import { INBOX_FILTERS } from '../model/table-search'
import { buttonVariants } from '@/components/ui/button-variants'
import { cn } from '@/shared/lib/utils'
import { PageHeader } from '@/shared/ui/PageHeader'
import { Inbox } from './Inbox'

const SEARCH_FIELDS = ['email', 'message']
const FILTER_IDS = ['folder', 'status', 'projectType']
const DEFAULT_SORT = { column: 'createdAt', direction: 'desc' } as const
const EXPORT_COLUMNS = ['email', 'createdAt', 'projectType', 'message', 'status'] as const

/** The header and the inbox share one set of filters, so what is exported is what is listed. */
function LoadedInbox() {
  const { t, i18n } = useTranslation()
  const { can } = useCurrentUser()
  const queryClient = useQueryClient()
  const inbox = useTableTotal(contactMessagesSource, '', INBOX_FILTERS).data
  const isFetching = useIsFetching({ queryKey: contactMessageKeys.all }) > 0
  const data = useTableData<ContactMessageRow>({
    collection: contactMessagesCollection(queryClient),
    searchFields: SEARCH_FIELDS,
    defaultSort: DEFAULT_SORT,
    filterIds: FILTER_IDS,
    defaultFilters: INBOX_FILTERS,
    remote: contactMessagesSource,
  })
  const exportList = () => {
    const columns = EXPORT_COLUMNS.map((id) => ({ id, label: t(`contactMessages.table.${id}`) }))
    if (data.exportUrl) downloadUrl(data.exportUrl(columns))
  }

  return (
    <TablePage
      title={t('contactMessages.title')}
      description={t('contactMessages.subtitle')}
      actions={
        <>
          <Badge variant="secondary" className="px-3 py-1 text-xs">
            {t('contactMessages.unreadBadge', {
              count: formatCount(inbox?.unreadCount ?? 0, i18n.language),
            })}
          </Badge>
          {can('contact_messages.export') && (
            <Button
              variant="outline"
              className="gap-2"
              disabled={!data.rows.length}
              onClick={exportList}
            >
              <Download className="size-4" />
              {t('dataTable.export')}
            </Button>
          )}
          <Button
            variant="outline"
            disabled={isFetching}
            onClick={() => queryClient.refetchQueries({ queryKey: contactMessageKeys.all })}
            className="gap-2"
          >
            <RefreshCcw className={cn('size-4', isFetching && 'animate-spin')} />
            {t('contactMessages.actions.refresh')}
          </Button>
        </>
      }
    >
      <Inbox data={data} />
    </TablePage>
  )
}

export function ContactMessagesPage() {
  const { t } = useTranslation()
  const { error, isError } = useTableTotal(contactMessagesSource, '', INBOX_FILTERS)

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

  if (isError) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={t('contactMessages.title')}
          description={t('contactMessages.subtitle')}
        />
        <Alert
          variant="destructive"
          className="max-w-2xl p-6 rounded-2xl flex flex-col gap-4 relative"
        >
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
    <ClientOnly
      fallback={
        <TablePage title={t('contactMessages.title')} description={t('contactMessages.subtitle')}>
          <TableSkeleton rows={6} />
        </TablePage>
      }
    >
      <LoadedInbox />
    </ClientOnly>
  )
}
