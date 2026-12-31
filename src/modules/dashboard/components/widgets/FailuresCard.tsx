import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { formatNumber, formatRelative } from '../../model/format'
import { isRecent, type SystemFailure } from '../../model/system'
import { StatusDot } from './StatusDot'

const CHAT = 'ai-chat:'

/** What failed on the server, the latest first. With `onShowAll`, only the start of the list. */
export function FailuresCard({
  failures,
  onShowAll,
}: Readonly<{ failures: SystemFailure[]; onShowAll?: () => void }>) {
  const { t, i18n } = useTranslation()
  const shown = onShowAll ? failures.slice(0, 3) : failures

  return (
    <Card data-card className="p-6">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="font-semibold">
          {t(onShowAll ? 'dashboard.system.errors.latest' : 'dashboard.system.errors.title')}
        </h2>
        {onShowAll && failures.length > shown.length ? (
          <Button variant="outline" className="h-11 md:h-9" onClick={onShowAll}>
            {t('dashboard.system.errors.showAll', { total: failures.length })}
          </Button>
        ) : null}
      </div>
      {failures.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{t('dashboard.system.errors.empty')}</p>
      ) : (
        <ul className="mt-2 divide-y">
          {shown.map((failure) => {
            const chat = failure.source.startsWith(CHAT)
            const recent = isRecent(failure)
            return (
              <li key={`${failure.source} ${failure.message}`} className="flex gap-3 py-3 text-sm">
                <StatusDot
                  state={recent ? 'error' : 'off'}
                  label={t(
                    recent ? 'dashboard.system.errors.recent' : 'dashboard.system.errors.older',
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium">
                    {chat
                      ? t(`aiLanguageAudit.error.${failure.message}`, {
                          defaultValue: failure.message,
                        })
                      : failure.message}
                  </p>
                  <p className="break-words text-muted-foreground">
                    {chat
                      ? t('dashboard.system.errors.chat', {
                          provider: failure.source.slice(CHAT.length),
                        })
                      : failure.source}
                  </p>
                </div>
                <div className="shrink-0 text-right text-muted-foreground">
                  <p className="tabular-nums">
                    {t('dashboard.system.errors.times', {
                      count: failure.occurrences,
                      value: formatNumber(failure.occurrences, i18n.language),
                    })}
                  </p>
                  <p>{formatRelative(failure.lastSeenAt, i18n.language)}</p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
