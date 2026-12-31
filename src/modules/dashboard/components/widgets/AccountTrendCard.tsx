import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { DashboardStats } from '../../api/dashboard.fn'
import { formatNumber, formatTime } from '../../model/format'
import { useAccountTrendText } from './useAccountTrendText'

// Recharts is heavy and this module's barrel is part of every dashboard screen.
const AccountTrendChart = React.lazy(() => import('./AccountTrendChart'))

interface AccountTrendCardProps {
  users: NonNullable<DashboardStats['users']>
  asOf: string
}

export function AccountTrendCard({ users, asOf }: Readonly<AccountTrendCardProps>) {
  const { t, i18n } = useTranslation()
  const trendText = useAccountTrendText()
  const isEmpty = users.newThisWeek + users.newLastWeek === 0

  return (
    <Card data-card className="flex min-h-96 flex-col gap-4 p-6 xl:col-span-3">
      <h2 className="font-semibold">{t('dashboard.overview.trend.title')}</h2>
      <dl className="flex gap-8">
        <div className="flex flex-col-reverse">
          <dt className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="size-2 rounded-full bg-primary" aria-hidden />
            {t('dashboard.overview.trend.thisWeek')}
          </dt>
          <dd className="text-5xl font-bold tabular-nums">
            {formatNumber(users.newThisWeek, i18n.language)}
          </dd>
        </div>
        <div className="flex flex-col-reverse">
          <dt className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="size-2 rounded-full bg-primary/35" aria-hidden />
            {t('dashboard.overview.trend.lastWeek')}
          </dt>
          <dd className="text-2xl font-bold tabular-nums text-muted-foreground">
            {formatNumber(users.newLastWeek, i18n.language)}
          </dd>
        </div>
      </dl>
      <div className="flex min-h-48 flex-1 flex-col">
        {isEmpty ? (
          <p className="m-auto text-sm text-muted-foreground">
            {t('dashboard.overview.trend.empty')}
          </p>
        ) : (
          <React.Suspense fallback={<Skeleton className="flex-1" />}>
            <AccountTrendChart newByDay={users.newByDay} asOf={asOf} label={trendText(users)} />
          </React.Suspense>
        )}
        {isEmpty ? null : (
          <p className="mt-2 text-sm text-muted-foreground">
            {t('dashboard.overview.trend.bars', { time: formatTime(asOf, i18n.language) })}
          </p>
        )}
      </div>
    </Card>
  )
}
