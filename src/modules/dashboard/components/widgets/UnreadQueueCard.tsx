import { IconInbox } from '@tabler/icons-react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { contactMessageKeys, markContactMessageReadFn } from '@/modules/contact-messages'
import { useCurrentUser } from '@/modules/users'
import { useTQMutation } from '@/shared/lib/query'
import { toast } from '@/shared/lib/toast'
import { cn } from '@/shared/lib/utils'
import type { DashboardStats } from '../../api/dashboard.fn'
import { dashboardKeys } from '../../api/dashboard.queries'
import { formatNumber, formatRelative } from '../../model/format'
import { UNREAD_CARD_ID } from './DashboardHeader'

const TOUCH = 'h-11 md:h-9'

function useMarkRead(onRead: () => void) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const onError = () => toast.error(t('contactMessages.messages.markError'))
  // The card, the inbox and the bell all show it.
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.all })
    void queryClient.invalidateQueries({ queryKey: contactMessageKeys.all })
  }

  return useTQMutation(
    ['dashboard', 'mark-read'],
    (id: string) => markContactMessageReadFn({ data: { id, read: true } }),
    {
      onSuccess: (_result, id) => {
        refresh()
        onRead()
        toast.success(t('contactMessages.messages.markReadSuccess'), {
          action: {
            label: t('dashboard.overview.undo'),
            onClick: () => {
              markContactMessageReadFn({ data: { id, read: false } }).then(refresh, onError)
            },
          },
        })
      },
      onError,
    },
  )
}

/** The page's one big number and the messages behind it, the longest waiting first. */
export function UnreadQueueCard({
  messages,
}: Readonly<{ messages: NonNullable<DashboardStats['contactMessages']> }>) {
  const { t, i18n } = useTranslation()
  const { can } = useCurrentUser()
  const heading = React.useRef<HTMLHeadingElement>(null)
  // The pressed button leaves with its row: keep the keyboard in the card.
  const markRead = useMarkRead(() => heading.current?.focus())
  const number = (value: number) => formatNumber(value, i18n.language)
  const typeLabel = (type: string) =>
    t(`dashboard.overview.projectTypes.${type}`, { defaultValue: t('dashboard.overview.other') })
  const types = Object.entries(messages.unreadByType).filter(([, value]) => value > 0)

  return (
    <Card
      data-card
      id={UNREAD_CARD_ID}
      className="grid grid-cols-1 scroll-mt-6 lg:min-h-72 lg:grid-cols-4 lg:divide-x"
    >
      <div className="space-y-4 p-6">
        <h2 ref={heading} tabIndex={-1} className="font-semibold outline-none">
          {t('dashboard.overview.queue.title')}
        </h2>
        <p className="text-5xl font-bold tabular-nums">{number(messages.unread)}</p>
        {types.length > 0 ? (
          <dl className="space-y-1 text-sm">
            {types.map(([type, value]) => (
              <div key={type} className="flex justify-between gap-3">
                <dt>{typeLabel(type)}</dt>
                <dd className="font-medium tabular-nums">{number(value)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <p className="text-sm text-muted-foreground">
          {t('dashboard.overview.queue.received', {
            week: number(messages.newThisWeek),
            total: number(messages.total),
          })}
        </p>
      </div>

      <div className="flex min-w-0 flex-col max-lg:border-t lg:col-span-3">
        {messages.oldestUnread.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconInbox aria-hidden />
              </EmptyMedia>
              <EmptyTitle>{t('dashboard.overview.queue.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{t('dashboard.overview.queue.emptyDescription')}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="divide-y">
            {messages.oldestUnread.map((message) => (
              <li
                key={message.id}
                className="flex flex-col gap-3 px-6 py-4 xl:flex-row xl:items-center xl:justify-between xl:gap-6"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex min-w-0 items-center gap-2 text-sm">
                    <span className="truncate font-medium">{message.email}</span>
                    <Badge variant="secondary" className="shrink-0">
                      {typeLabel(message.projectType)}
                    </Badge>
                    <span className="shrink-0 text-muted-foreground">
                      {formatRelative(message.createdAt, i18n.language)}
                    </span>
                  </div>
                  {/* The inbox opens the whole text; here it is cut at two lines. */}
                  <Link
                    to="/dashboard/contact-messages"
                    search={{ status: 'new', q: message.email }}
                    className="line-clamp-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    {message.message || t('contactMessages.table.emptyMessage')}
                  </Link>
                </div>
                <div className="flex shrink-0 gap-2">
                  <a
                    href={`mailto:${message.email}`}
                    className={cn(buttonVariants({ variant: 'outline' }), TOUCH)}
                    aria-label={t('dashboard.overview.queue.replyTo', { email: message.email })}
                  >
                    {t('dashboard.overview.queue.reply')}
                  </a>
                  {can('contact_messages.update') ? (
                    <Button
                      variant="ghost"
                      className={TOUCH}
                      // Not `disabled`: that drops the keyboard focus when the update fails.
                      aria-disabled={markRead.isPending}
                      onClick={() => {
                        if (!markRead.isPending) markRead.mutate(message.id)
                      }}
                      aria-label={t('dashboard.overview.queue.markReadOf', {
                        email: message.email,
                      })}
                    >
                      {t('contactMessages.actions.markRead')}
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
        {messages.unread > messages.oldestUnread.length ? (
          <p className="mt-auto border-t px-6 py-3 text-sm text-muted-foreground">
            {t('dashboard.overview.queue.showing', {
              shown: messages.oldestUnread.length,
              total: number(messages.unread),
            })}
          </p>
        ) : null}
      </div>
    </Card>
  )
}
