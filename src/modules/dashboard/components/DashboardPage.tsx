import { IconAlertTriangle, IconLock } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useCurrentUser } from '@/modules/users'
import { cn } from '@/shared/lib/utils'
import { useDashboardStats } from '../api/dashboard.queries'
import { AccountsCard } from './widgets/AccountsCard'
import { AccountTrendCard } from './widgets/AccountTrendCard'
import { DashboardHeader } from './widgets/DashboardHeader'
import { RecentSignupsWidget } from './widgets/RecentSignupsWidget'
import { UnreadQueueCard } from './widgets/UnreadQueueCard'

const TREND_ROW = 'grid grid-cols-1 gap-6 xl:grid-cols-5'

function SkeletonCard({ className }: Readonly<{ className: string }>) {
  return (
    <Card data-card className={cn('flex flex-col gap-4 p-6', className)}>
      <Skeleton className="h-6 w-40" />
      <Skeleton className="flex-1" />
    </Card>
  )
}

/** Nothing loaded, or a refresh failed over numbers that are now old. Never a zero. */
function LoadError({ isStale, onRetry }: Readonly<{ isStale: boolean; onRetry: () => void }>) {
  const { t } = useTranslation()
  return (
    <Alert variant={isStale ? 'warning' : 'destructive'}>
      <IconAlertTriangle className="size-5" aria-hidden />
      {/* AlertTitle is an h5, a level this page skips. */}
      <h2 className="mb-1 text-sm font-semibold">
        {isStale ? t('dashboard.overview.stale.title') : t('dashboard.error.title')}
      </h2>
      <AlertDescription className="space-y-3 text-sm text-foreground opacity-100">
        <p>
          {isStale ? t('dashboard.overview.stale.description') : t('dashboard.error.description')}
        </p>
        <Button variant="outline" className="h-11 md:h-9" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      </AlertDescription>
    </Alert>
  )
}

function NothingToShow() {
  const { t } = useTranslation()
  return (
    <Card data-card className="flex min-h-80">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconLock aria-hidden />
          </EmptyMedia>
          <EmptyTitle>{t('dashboard.overview.noAccess.title')}</EmptyTitle>
          <EmptyDescription>{t('dashboard.overview.noAccess.description')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link
            to="/dashboard/help"
            className={cn(buttonVariants({ variant: 'outline' }), 'h-11 md:h-9')}
          >
            {t('sidebar.secondary.help')}
          </Link>
        </EmptyContent>
      </Empty>
    </Card>
  )
}

export function DashboardPage() {
  const { can, isReady } = useCurrentUser()
  const { data, isPending, isError, isFetching, refetch } = useDashboardStats()
  const retry = () => void refetch()

  const messages = data?.contactMessages
  const users = data?.users
  // While loading, draw only the boxes this person will get.
  const expects = (permission: string) => isPending && (!isReady || can(permission))

  return (
    <div className="flex flex-col gap-6" aria-busy={isPending}>
      <DashboardHeader
        data={data}
        isLoading={isPending}
        isFetching={isFetching}
        onRefresh={retry}
      />

      {isError ? <LoadError isStale={data !== undefined} onRetry={retry} /> : null}
      {data && !messages && !users ? <NothingToShow /> : null}

      {messages ? <UnreadQueueCard messages={messages} /> : null}
      {expects('contact_messages.read') ? <SkeletonCard className="min-h-72" /> : null}

      {data && users ? (
        <>
          <div className={TREND_ROW}>
            <AccountTrendCard users={users} asOf={data.asOf} isHero={!messages} />
            <RecentSignupsWidget accounts={data.recentSignups} />
          </div>
          <AccountsCard users={users} activeSessions={data.sessions?.active ?? 0} />
        </>
      ) : null}
      {expects('users.read') ? (
        <>
          <div className={TREND_ROW}>
            <SkeletonCard className="min-h-96 xl:col-span-3" />
            <SkeletonCard className="min-h-96 xl:col-span-2" />
          </div>
          <SkeletonCard className="min-h-60" />
        </>
      ) : null}
    </div>
  )
}
