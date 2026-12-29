import { useTranslation } from 'react-i18next'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import type { RecentSignup } from '../../api/dashboard.fn'
import { formatRelative } from '../../model/format'

function initials(name: string) {
  return name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export function RecentSignupsWidget({ accounts }: Readonly<{ accounts: RecentSignup[] }>) {
  const { t, i18n } = useTranslation()

  return (
    <Card data-card className="flex min-h-96 flex-col gap-2 p-6 xl:col-span-2">
      <h2 className="font-semibold">{t('dashboard.overview.recentSignups.title')}</h2>
      {accounts.length === 0 ? (
        <p className="m-auto text-sm text-muted-foreground">
          {t('dashboard.overview.recentSignups.empty')}
        </p>
      ) : (
        <ul className="flex flex-1 flex-col divide-y">
          {accounts.map((account) => (
            <li key={account.id} className="flex max-h-18 flex-1 items-center gap-3 py-2">
              <Avatar className="size-8">
                {account.avatar ? <AvatarImage src={account.avatar} alt="" /> : null}
                <AvatarFallback className="text-xs">{initials(account.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-medium">{account.name}</p>
                <p className="truncate text-muted-foreground">{account.email}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground">
                {formatRelative(account.createdAt, i18n.language)}
                <Badge variant="outline">
                  {t(`dashboard.overview.providers.${account.provider}`, {
                    defaultValue: account.provider,
                  })}
                </Badge>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
