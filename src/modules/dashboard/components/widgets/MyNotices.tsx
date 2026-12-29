import { IconBell } from '@tabler/icons-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { type MyNotice, readMyNoticesFn } from '@/modules/users'
import { toast } from '@/shared/lib/toast'
import { dashboardKeys } from '../../api/dashboard.queries'
import { formatRelative } from '../../model/format'
import { StatusDot } from './StatusDot'

export function MyNotices({ notices }: Readonly<{ notices: MyNotice[] }>) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const readAll = useMutation({
    mutationFn: () => readMyNoticesFn(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: dashboardKeys.myNotices() }),
    onError: () => toast.error(t('dashboard.panel.notices.failed')),
  })

  if (notices.length === 0) {
    return (
      <Card data-card className="flex min-h-60">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconBell aria-hidden />
            </EmptyMedia>
            <EmptyTitle>{t('dashboard.panel.notices.emptyTitle')}</EmptyTitle>
            <EmptyDescription>{t('dashboard.panel.notices.emptyDescription')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </Card>
    )
  }

  return (
    <Card data-card className="p-6">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{t('dashboard.panel.notices.title')}</h2>
        {notices.some(({ isRead }) => !isRead) ? (
          <Button
            variant="outline"
            className="h-11 md:h-9"
            onClick={() => readAll.mutate()}
            disabled={readAll.isPending}
          >
            {t('dashboard.panel.notices.readAll')}
          </Button>
        ) : null}
      </div>
      <ul className="mt-2 divide-y">
        {notices.map((notice) => {
          const role =
            notice.kind === 'role-changed'
              ? t(`users.roles.${notice.body}`, { defaultValue: notice.body })
              : undefined
          const title = t(`dashboard.panel.notices.kinds.${notice.kind}`, {
            defaultValue: notice.title,
            role,
          })
          return (
            <li key={notice.id} className="flex gap-3 py-3 text-sm">
              <StatusDot
                state={notice.isRead ? 'off' : 'ok'}
                label={t(
                  notice.isRead ? 'dashboard.panel.notices.read' : 'dashboard.panel.notices.unread',
                )}
              />
              <div className="min-w-0 flex-1">
                {notice.link ? (
                  <Link to={notice.link} className="font-medium underline-offset-4 hover:underline">
                    {title}
                  </Link>
                ) : (
                  <p className="font-medium">{title}</p>
                )}
                {notice.kind === 'contact-message' ? (
                  <p className="line-clamp-2 text-muted-foreground">{notice.body}</p>
                ) : null}
              </div>
              <p className="shrink-0 text-muted-foreground">
                {formatRelative(notice.createdAt, i18n.language)}
              </p>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
