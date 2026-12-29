import { IconBell, IconChartBar, IconUser } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCurrentUser } from '@/modules/users'
import { useRouteSearch } from '@/shared/hooks/use-route-search'
import { PageHeader } from '@/shared/ui/PageHeader'
import { useMyAccount, useMyNotices } from '../api/dashboard.queries'
import { LoadError, SkeletonCard } from './widgets/LoadError'
import { MyAccount } from './widgets/MyAccount'
import { MyAiUsage } from './widgets/MyAiUsage'
import { MyNotices } from './widgets/MyNotices'

/** What a query brings, or that it is loading or failed. */
function Loaded<TData>({
  query: { data, isError, refetch },
  children,
}: Readonly<{
  query: { data?: TData; isError: boolean; refetch: () => unknown }
  children: (data: TData) => ReactNode
}>) {
  return (
    <div className="flex flex-col gap-6">
      {isError ? <LoadError isStale={data !== undefined} onRetry={() => void refetch()} /> : null}
      {data === undefined ? isError ? null : <SkeletonCard className="min-h-60" /> : children(data)}
    </div>
  )
}

/** Only what is about the reader. What is about the app is in `SystemInfoPage`. */
export function DashboardPage() {
  const { t } = useTranslation()
  const { can, isReady } = useCurrentUser()
  const [params, setParams] = useRouteSearch()
  const notices = useMyNotices()
  const account = useMyAccount()
  const usesAi = can('ai_chat.use')
  const first = usesAi || !isReady ? 'ai' : 'notices'
  const tab = params.tab === 'ai' && isReady && !usesAi ? first : (params.tab ?? first)
  const unread = notices.data?.filter(({ isRead }) => !isRead).length ?? 0

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('dashboard.title')} description={t('dashboard.panel.description')} />
      <Tabs
        value={tab}
        onValueChange={(next) => setParams({ tab: next === first ? undefined : next })}
        className="flex flex-col gap-6"
      >
        <TabsList variant="line" className="w-full justify-start overflow-x-auto border-b">
          {usesAi || !isReady ? (
            <TabsTrigger value="ai" className="flex-none px-2 md:px-3 max-md:[&_svg]:hidden">
              <IconChartBar className="size-4" />
              {t('dashboard.panel.tabs.ai')}
            </TabsTrigger>
          ) : null}
          <TabsTrigger value="notices" className="flex-none px-2 md:px-3 max-md:[&_svg]:hidden">
            <IconBell className="size-4" />
            {t('dashboard.panel.tabs.notices')}
            {unread > 0 ? <Badge variant="secondary">{unread}</Badge> : null}
          </TabsTrigger>
          <TabsTrigger value="account" className="flex-none px-2 md:px-3 max-md:[&_svg]:hidden">
            <IconUser className="size-4" />
            {t('dashboard.panel.tabs.account')}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="ai">
          {isReady ? <MyAiUsage /> : <SkeletonCard className="min-h-96" />}
        </TabsContent>
        <TabsContent value="notices">
          <Loaded query={notices}>{(data) => <MyNotices notices={data} />}</Loaded>
        </TabsContent>
        <TabsContent value="account">
          <Loaded query={account}>{(data) => <MyAccount account={data} />}</Loaded>
        </TabsContent>
      </Tabs>
    </div>
  )
}
