import { IconRefresh } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/shared/lib/utils'
import type { DashboardStats } from '../../api/dashboard.fn'
import { formatNumber, formatRelative, formatTime } from '../../model/format'
import { useAccountTrendText } from './useAccountTrendText'

export const UNREAD_CARD_ID = 'unread-messages'

interface DashboardHeaderProps {
  data: DashboardStats | undefined
  isLoading: boolean
  isFetching: boolean
  onRefresh: () => void
}

function Summary({ data }: Readonly<{ data: DashboardStats }>) {
  const { t, i18n } = useTranslation()
  const trendText = useAccountTrendText()
  const { users, contactMessages: messages } = data
  const oldest = messages?.oldestUnread[0]

  return (
    <p className="text-muted-foreground">
      {users ? trendText(users) : null}
      {messages && oldest ? (
        <a
          href={`#${UNREAD_CARD_ID}`}
          className="block w-fit font-medium text-foreground underline underline-offset-4 hover:text-primary"
        >
          {t('dashboard.overview.summary.unread', {
            count: messages.unread,
            value: formatNumber(messages.unread, i18n.language),
            when: formatRelative(oldest.createdAt, i18n.language),
          })}
        </a>
      ) : null}
      {messages && !oldest ? (
        <span className="block">{t('dashboard.overview.summary.allRead')}</span>
      ) : null}
    </p>
  )
}

/** Title, what happened and what waits, and where to go from here. */
export function DashboardHeader({
  data,
  isLoading,
  isFetching,
  onRefresh,
}: Readonly<DashboardHeaderProps>) {
  const { t, i18n } = useTranslation()
  const primary = cn(buttonVariants(), 'h-11 md:h-9')

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">{t('dashboard.title')}</h1>
        {isLoading ? <Skeleton className="h-12 w-full md:w-96" /> : null}
        {data ? <Summary data={data} /> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {data ? (
          <p className="mr-2 text-sm tabular-nums text-muted-foreground">
            {t('dashboard.overview.updatedAt', {
              time: formatTime(data.asOf, i18n.language),
            })}
          </p>
        ) : null}
        <Button
          variant="outline"
          size="icon"
          className="size-11 md:size-9"
          onClick={onRefresh}
          disabled={isFetching}
          aria-label={t('common.actions.refresh')}
          data-refresh
        >
          <IconRefresh
            className={cn(isFetching && 'animate-spin motion-reduce:animate-none')}
            aria-hidden
          />
        </Button>
        {data?.contactMessages ? (
          <Link
            to="/dashboard/contact-messages"
            // What waits, in the order of the card below.
            search={{ status: 'new', sort: 'createdAt', dir: 'asc' }}
            className={primary}
          >
            {t('dashboard.overview.openInbox')}
          </Link>
        ) : null}
        {data?.users && !data.contactMessages ? (
          <Link to="/dashboard/users" className={primary}>
            {t('dashboard.overview.openUsers')}
          </Link>
        ) : null}
      </div>
    </div>
  )
}
