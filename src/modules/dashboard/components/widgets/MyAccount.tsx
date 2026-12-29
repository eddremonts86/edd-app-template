import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { closeMySessionsFn, type MyAccount as Account, useCurrentUser } from '@/modules/users'
import { toast } from '@/shared/lib/toast'
import { dashboardKeys, useMyPlan } from '../../api/dashboard.queries'
import { formatRelative } from '../../model/format'

const SHOWN = 5

function Row({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-right font-medium">{children}</dd>
    </div>
  )
}

function Plan() {
  const { t } = useTranslation()
  const status = useMyPlan()
  return (
    <Link to="/dashboard/settings/billing" className="underline underline-offset-4">
      {t(status ? `billing.status.${status}` : 'billing.status.none', {
        defaultValue: t('billing.status.unknown'),
      })}
    </Link>
  )
}

function Sessions({ sessions }: Readonly<{ sessions: NonNullable<Account['sessions']> }>) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [showsAll, setShowsAll] = useState(false)
  const [asks, setAsks] = useState(false)
  const close = useMutation({
    mutationFn: (id?: string) => closeMySessionsFn({ data: { id } }),
    onSuccess: () => {
      setAsks(false)
      toast.success(t('dashboard.panel.account.closed'))
      return queryClient.invalidateQueries({ queryKey: dashboardKeys.myAccount() })
    },
    onError: () => toast.error(t('dashboard.panel.account.closeFailed')),
  })
  const others = sessions.filter(({ isCurrent }) => !isCurrent).length

  return (
    <Card data-card className="p-6">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{t('dashboard.panel.account.sessions')}</h2>
        {others > 0 ? (
          <Button variant="outline" className="h-11 md:h-9" onClick={() => setAsks(true)}>
            {t('dashboard.panel.account.closeOthers')}
          </Button>
        ) : null}
      </div>
      <ul className="mt-2 divide-y">
        {(showsAll ? sessions : sessions.slice(0, SHOWN)).map((session) => {
          const device = session.device ?? t('dashboard.panel.account.unknownDevice')
          const started = formatRelative(session.startedAt, i18n.language)
          return (
            <li key={session.id} className="flex min-h-14 items-center gap-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{device}</p>
                <p className="text-muted-foreground">
                  {t('dashboard.panel.account.started', { when: started })}
                </p>
              </div>
              {session.isCurrent ? (
                <Badge variant="success">{t('dashboard.panel.account.thisSession')}</Badge>
              ) : (
                <Button
                  variant="ghost"
                  className="h-11 md:h-9"
                  onClick={() => close.mutate(session.id)}
                  disabled={close.isPending}
                  aria-label={t('dashboard.panel.account.closeOne', { device, when: started })}
                >
                  {t('dashboard.panel.account.close')}
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      {sessions.length > SHOWN && !showsAll ? (
        <Button variant="link" className="mt-2 px-0" onClick={() => setShowsAll(true)}>
          {t('dashboard.panel.account.showAll', { total: sessions.length })}
        </Button>
      ) : null}
      <AlertDialog open={asks} onOpenChange={setAsks}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('dashboard.panel.account.confirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('dashboard.panel.account.confirmDescription', { count: others })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => close.mutate(undefined)} disabled={close.isPending}>
              {t('dashboard.panel.account.closeOthers')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

export function MyAccount({ account }: Readonly<{ account: Account }>) {
  const { t } = useTranslation()
  const { can } = useCurrentUser()

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Card data-card className="p-6">
        <h2 className="flex min-h-9 items-center font-semibold">
          {t('dashboard.panel.account.title')}
        </h2>
        <dl className="mt-2 divide-y text-sm">
          <Row label={t('dashboard.panel.account.name')}>{account.name}</Row>
          <Row label={t('dashboard.panel.account.email')}>{account.email}</Row>
          <Row label={t('dashboard.panel.account.role')}>
            {t(`users.roles.${account.roleKey}`, { defaultValue: account.roleName })}
          </Row>
          <Row label={t('dashboard.panel.account.signIn')}>
            {t(`dashboard.overview.providers.${account.provider}`, {
              defaultValue: account.provider,
            })}
          </Row>
          {can('billing.read') ? (
            <Row label={t('dashboard.panel.account.plan')}>
              <Plan />
            </Row>
          ) : null}
        </dl>
      </Card>
      {account.sessions ? <Sessions sessions={account.sessions} /> : null}
    </div>
  )
}
