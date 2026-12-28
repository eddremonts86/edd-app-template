import { IconUser } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from '@/components/ui'
import { WidgetRefreshButton, WidgetRefreshingIndicator } from '@/modules/core/widget'
import { useUsers } from '@/modules/users'
import { formatCount } from '@/shared/lib/table/query'
import { useTableTotal } from '@/shared/ui/tables'
import { usersSource } from '../api/users.table'

export function UserDirectoryStatsWidget() {
  const { t, i18n } = useTranslation()
  const { data: users = [], isLoading, isFetching, refetch } = useUsers(200)
  const total = useTableTotal(usersSource)

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader>
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-4 w-2/3 mt-2" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-28 w-full" />
        </CardContent>
      </Card>
    )
  }

  const totalUsers = formatCount(total.data?.totalCount ?? users.length, i18n.language)
  // Placeholder breakdown — extend in your app with real categories
  const recentUsers = users.filter(
    // oxlint-disable-next-line react-hooks/purity -- time-bucketed filter; recomputes each render is fine
    (u) => Date.now() - new Date(u.createdAt).getTime() < 7 * 24 * 60 * 60 * 1000,
  ).length
  const topDepts: [string, number | string][] = [
    [t('users.stats.total', 'Total Users'), totalUsers],
    [t('users.stats.recent', 'Joined This Week'), recentUsers],
  ]

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-col gap-2 @md:flex-row @md:items-center @md:justify-between space-y-0 pb-3">
        <div className="min-w-0">
          <CardTitle>{t('dashboard.widgets.userStats', 'User Directory')}</CardTitle>
          <CardDescription>
            {t('dashboard.widgets.userStatsDesc', 'Team headcount and top departments.')}
          </CardDescription>
          {isFetching ? (
            <div className="mt-1">
              <WidgetRefreshingIndicator />
            </div>
          ) : null}
        </div>
        <WidgetRefreshButton
          isRefreshing={isFetching}
          onRefresh={() => {
            void refetch()
            void total.refetch()
          }}
          label={t('dashboard.actions.refreshUserStats', 'Refresh user stats')}
        />
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 shrink-0">
              <IconUser className="h-6 w-6 text-primary" />
            </div>
            <div>
              <div className="text-3xl font-bold">{totalUsers}</div>
              <div className="text-xs text-muted-foreground">
                {t('dashboard.widgets.totalUsers', 'Total users')}
              </div>
            </div>
          </div>
          {topDepts.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t('dashboard.widgets.topDepartments', 'Top Departments')}
              </p>
              {topDepts.map(([dept, count]) => (
                <div key={dept} className="flex items-center justify-between gap-2">
                  <span className="text-sm truncate">{dept}</span>
                  <span className="text-sm font-medium tabular-nums">{count}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
