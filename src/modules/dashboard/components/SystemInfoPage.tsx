import {
  IconAlertTriangle,
  IconHeartbeat,
  IconMessages,
  IconRefresh,
  IconUsers,
} from '@tabler/icons-react'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AiUsageBlocks } from '@/modules/settings'
import { useCurrentUser } from '@/modules/users'
import { useRouteSearch } from '@/shared/hooks/use-route-search'
import { cn } from '@/shared/lib/utils'
import { PageHeader } from '@/shared/ui/PageHeader'
import {
  dashboardKeys,
  useAllAiUsage,
  useDashboardStats,
  useSystemFailures,
  useSystemHealth,
} from '../api/dashboard.queries'
import { formatTime } from '../model/format'
import { isRecent, needsAttention } from '../model/system'
import { AccountsCard } from './widgets/AccountsCard'
import { AccountTrendCard } from './widgets/AccountTrendCard'
import { FailuresCard } from './widgets/FailuresCard'
import { LoadError, SkeletonCard } from './widgets/LoadError'
import { RecentSignupsWidget } from './widgets/RecentSignupsWidget'
import { ServicesCard } from './widgets/ServicesCard'
import { UnreadQueueCard } from './widgets/UnreadQueueCard'

const TREND_ROW = 'grid grid-cols-1 gap-6 xl:grid-cols-5'
const TAB = 'flex-none px-2 md:px-3 max-md:[&_svg]:hidden'

function People() {
  const { data, isPending, isError, refetch } = useDashboardStats()
  return (
    <div className="flex flex-col gap-6">
      {isError ? <LoadError isStale={Boolean(data)} onRetry={() => void refetch()} /> : null}
      {isPending ? (
        <div className={TREND_ROW}>
          <SkeletonCard className="min-h-96 xl:col-span-3" />
          <SkeletonCard className="min-h-96 xl:col-span-2" />
        </div>
      ) : null}
      {data?.users ? (
        <>
          <div className={TREND_ROW}>
            <AccountTrendCard users={data.users} asOf={data.asOf} />
            <RecentSignupsWidget accounts={data.recentSignups} />
          </div>
          <AccountsCard users={data.users} activeSessions={data.sessions?.active ?? 0} />
        </>
      ) : null}
    </div>
  )
}

function Messages() {
  const { t } = useTranslation()
  const { data, isPending, isError, refetch } = useDashboardStats()
  return (
    <>
      {isError ? <LoadError isStale={Boolean(data)} onRetry={() => void refetch()} /> : null}
      {isPending ? <SkeletonCard className="min-h-72" /> : null}
      {data?.contactMessages ? (
        <div className="space-y-3">
          <UnreadQueueCard messages={data.contactMessages} />
          <Link
            to="/dashboard/contact-messages"
            // What waits, in the order of the card above.
            search={{ status: 'new', sort: 'createdAt', dir: 'asc' }}
            className={cn(buttonVariants({ variant: 'outline' }), 'h-11 md:h-9')}
          >
            {t('dashboard.overview.openInbox')}
          </Link>
        </div>
      ) : null}
    </>
  )
}

function EverybodysAi() {
  const { data, isPending, isError, refetch } = useAllAiUsage()
  return (
    <>
      {isError ? <LoadError isStale={Boolean(data)} onRetry={() => void refetch()} /> : null}
      {isPending ? <SkeletonCard className="min-h-96" /> : null}
      {data ? <AiUsageBlocks rows={data} cards /> : null}
    </>
  )
}

/** What is about the app and not about the reader: what fails, who joins and what waits. */
export function SystemInfoPage() {
  const { t, i18n } = useTranslation()
  const { can } = useCurrentUser()
  const [params, setParams] = useRouteSearch()
  const queryClient = useQueryClient()
  const isFetching = useIsFetching({ queryKey: dashboardKeys.all }) > 0
  const health = useSystemHealth()
  const failures = useSystemFailures()

  const seesPeople = can('users.read')
  const seesMessages = can('contact_messages.read')
  const seesAi = can('ai_log.read_all')
  const visible: Record<string, boolean> = {
    errors: true,
    people: seesPeople,
    activity: seesMessages || seesAi,
  }
  const tab = params.tab && visible[params.tab] ? params.tab : 'status'
  const show = (next: string) => setParams({ tab: next === 'status' ? undefined : next })
  const problems = health.data?.services.filter(needsAttention).length ?? 0
  const recent = failures.data?.filter((failure) => isRecent(failure)).length ?? 0

  const failuresError = failures.isError ? (
    <LoadError isStale={Boolean(failures.data)} onRetry={() => void failures.refetch()} />
  ) : null
  const loading = <SkeletonCard className="min-h-60" />

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('sidebar.main.systemInfo')}
        description={t('dashboard.system.description')}
        actions={
          <>
            {health.data ? (
              <p className="mr-2 text-sm tabular-nums text-muted-foreground">
                {t('dashboard.overview.updatedAt', {
                  time: formatTime(health.data.asOf, i18n.language),
                })}
              </p>
            ) : null}
            <Button
              variant="outline"
              size="icon"
              className="size-11 md:size-9"
              onClick={() => void queryClient.invalidateQueries({ queryKey: dashboardKeys.all })}
              disabled={isFetching}
              aria-label={t('common.actions.refresh')}
              data-refresh
            >
              <IconRefresh
                className={cn(isFetching && 'animate-spin motion-reduce:animate-none')}
                aria-hidden
              />
            </Button>
          </>
        }
      />
      <Tabs value={tab} onValueChange={show} className="flex flex-col gap-6">
        <TabsList variant="line" className="w-full justify-start overflow-x-auto border-b">
          <TabsTrigger value="status" className={TAB}>
            <IconHeartbeat className="size-4" />
            {t('dashboard.system.tabs.status')}
            {problems > 0 ? <Badge variant="destructive">{problems}</Badge> : null}
          </TabsTrigger>
          <TabsTrigger value="errors" className={TAB}>
            <IconAlertTriangle className="size-4" />
            {t('dashboard.system.tabs.errors')}
            {recent > 0 ? <Badge variant="destructive">{recent}</Badge> : null}
          </TabsTrigger>
          {visible.people ? (
            <TabsTrigger value="people" className={TAB}>
              <IconUsers className="size-4" />
              {t('dashboard.system.tabs.people')}
            </TabsTrigger>
          ) : null}
          {visible.activity ? (
            <TabsTrigger value="activity" className={TAB}>
              <IconMessages className="size-4" />
              {t('dashboard.system.tabs.activity')}
            </TabsTrigger>
          ) : null}
        </TabsList>
        <TabsContent value="status" className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
          {health.isError ? (
            <LoadError isStale={Boolean(health.data)} onRetry={() => void health.refetch()} />
          ) : null}
          {health.isPending ? loading : null}
          {health.data ? <ServicesCard services={health.data.services} /> : null}
          {failuresError}
          {failures.data ? (
            <FailuresCard failures={failures.data} onShowAll={() => show('errors')} />
          ) : null}
        </TabsContent>
        <TabsContent value="errors" className="flex flex-col gap-6">
          {failuresError}
          {failures.isPending ? loading : null}
          {failures.data ? <FailuresCard failures={failures.data} /> : null}
        </TabsContent>
        <TabsContent value="people">
          <People />
        </TabsContent>
        <TabsContent value="activity" className="flex flex-col gap-6">
          {seesMessages ? <Messages /> : null}
          {seesAi ? <EverybodysAi /> : null}
        </TabsContent>
      </Tabs>
    </div>
  )
}
