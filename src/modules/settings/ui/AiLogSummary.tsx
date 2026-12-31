import { useTranslation } from 'react-i18next'
import { intlLocale } from '@/shared/lib/i18n/locales'
import { type AuditLog, formatSeconds, summarizeLogs } from '../model/ai-log'

/** The last 7 days in three figures. */
export function AiLogSummary({ logs }: Readonly<{ logs: AuditLog[] }>) {
  const { t, i18n } = useTranslation()
  const locale = intlLocale(i18n.language)
  const { questions, failed, averages } = summarizeLogs(logs)
  const number = new Intl.NumberFormat(locale)

  return (
    <section className="shrink-0 space-y-2" aria-label={t('aiLanguageAudit.summary.title')}>
      <p className="text-xs text-muted-foreground">{t('aiLanguageAudit.summary.title')}</p>
      <dl className="grid grid-cols-2 gap-x-8 gap-y-3 rounded-lg border p-4 text-sm sm:flex sm:flex-wrap">
        <Figure label={t('aiLanguageAudit.summary.questions')} value={number.format(questions)} />
        <Figure label={t('aiLanguageAudit.summary.failed')} value={number.format(failed)} />
        {averages.length === 0 ? (
          <Figure label={t('aiLanguageAudit.summary.average')} value="—" />
        ) : (
          averages.map(({ providerId, ms }) => (
            <Figure
              key={providerId}
              label={`${t('aiLanguageAudit.summary.average')} · ${providerId}`}
              value={formatSeconds(ms, locale)}
            />
          ))
        )}
      </dl>
    </section>
  )
}

function Figure({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <div className="flex min-w-24 flex-col-reverse justify-end">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
