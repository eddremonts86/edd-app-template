import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/card'
import { cn } from '@/shared/lib/utils'
import type { DashboardStats } from '../../api/dashboard.fn'
import { formatNumber } from '../../model/format'
import { BreakdownBars } from './BreakdownBars'

interface AccountsCardProps {
  users: NonNullable<DashboardStats['users']>
  activeSessions: number
}

/** Everyone who has an account, and what that total is made of. */
export function AccountsCard({ users, activeSessions }: Readonly<AccountsCardProps>) {
  const { t, i18n } = useTranslation()

  return (
    <Card data-card className="grid min-h-60 gap-6 p-6 md:grid-cols-2 lg:grid-cols-4">
      <div className="flex flex-col items-start gap-1 md:max-lg:col-span-2">
        <h2 className="font-semibold">{t('dashboard.overview.accounts.title')}</h2>
        <p className="mt-3 text-2xl font-bold tabular-nums">
          {formatNumber(users.total, i18n.language)}
        </p>
        <p className="text-sm text-muted-foreground">
          {t('dashboard.overview.accounts.sessions', {
            count: activeSessions,
            value: formatNumber(activeSessions, i18n.language),
          })}
        </p>
        <Link
          to="/dashboard/settings/users"
          className={cn(buttonVariants({ variant: 'outline' }), 'mt-4 h-11 md:h-9 lg:mt-auto')}
        >
          {t('dashboard.overview.openUsers')}
        </Link>
      </div>
      {users.total > 0 ? (
        <div className="grid gap-6 md:col-span-2 md:grid-cols-2 lg:col-span-3">
          <BreakdownBars
            title={t('dashboard.overview.accounts.byRole')}
            parts={users.byRole}
            labelFor={(role) =>
              t(`users.roles.${role}`, { defaultValue: t('dashboard.overview.other') })
            }
          />
          <BreakdownBars
            title={t('dashboard.overview.accounts.byProvider')}
            parts={users.byProvider}
            labelFor={(provider) =>
              t(`dashboard.overview.providers.${provider}`, {
                defaultValue: t('dashboard.overview.other'),
              })
            }
          />
        </div>
      ) : null}
    </Card>
  )
}
