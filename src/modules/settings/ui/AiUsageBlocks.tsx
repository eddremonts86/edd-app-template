import { Suspense, lazy, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { intlLocale } from '@/shared/lib/i18n/locales'
import { cn } from '@/shared/lib/utils'
import {
  USAGE_UNITS,
  type UsageRow,
  type UsageUnit,
  usagePeriods,
  usageSeries,
  usageTotals,
} from '../model/ai-usage'

// Recharts is heavy, so it loads only when there is something to draw.
const AiUsageChart = lazy(() => import('./AiUsageChart'))

/**
 * All the tokens ever used, and beside them how they and the questions spread over time.
 * `personal`: the rows are the reader's own. `cards`: drawn as cards of the dashboard.
 */
export function AiUsageBlocks({
  rows,
  personal = false,
  cards = false,
}: Readonly<{ rows: UsageRow[]; personal?: boolean; cards?: boolean }>) {
  const { t, i18n } = useTranslation()
  const [unit, setUnit] = useState<UsageUnit>('day')

  const locale = intlLocale(i18n.language)
  const number = new Intl.NumberFormat(locale)
  const { named, rest } = usageSeries(rows)
  const series = named.map((label, index) => ({ label, color: `var(--chart-${index + 1})` }))
  if (rest) {
    series.push({ label: t('aiLanguageAudit.usage.others'), color: 'var(--muted-foreground)' })
  }
  const { sent, received, since, byProvider } = usageTotals(rows)
  const periods = usagePeriods(rows, unit)
  const Heading = cards ? 'h2' : 'h3'
  const heading = cards ? 'font-semibold' : 'text-sm font-medium'
  const block = cards
    ? 'rounded-xl border bg-card p-6 text-card-foreground shadow'
    : 'rounded-lg border p-4'

  return (
    <div
      className={cn('grid shrink-0 xl:grid-cols-[15rem_minmax(0,1fr)]', cards ? 'gap-6' : 'gap-4')}
    >
      <section
        data-card={cards || undefined}
        className={cn('space-y-4', block)}
        aria-labelledby="ai-usage-total"
      >
        <Heading id="ai-usage-total" className={heading}>
          {t(personal ? 'aiLanguageAudit.usage.mine.total' : 'aiLanguageAudit.usage.total')}
        </Heading>
        <div className="space-y-1">
          <p className="text-3xl font-bold tabular-nums">{number.format(sent + received)}</p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {t('aiLanguageAudit.tokens.in', { value: number.format(sent) })} ·{' '}
            {t('aiLanguageAudit.tokens.out', { value: number.format(received) })}
          </p>
        </div>
        <dl className="space-y-2 border-t pt-4 text-sm">
          {series.map(({ label, color }, index) => (
            <div key={label} className="flex items-center gap-2">
              <span className="size-2 rounded-xs" style={{ background: color }} aria-hidden />
              <dt className="min-w-0 truncate text-muted-foreground">{label}</dt>
              <dd className="ml-auto tabular-nums">{number.format(byProvider[index] ?? 0)}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted-foreground">
          {since
            ? t('aiLanguageAudit.usage.since', {
                date: new Intl.DateTimeFormat(locale, {
                  dateStyle: 'medium',
                  timeZone: 'UTC',
                }).format(new Date(since)),
              })
            : t('aiLanguageAudit.usage.none')}
        </p>
      </section>

      <section
        data-card={cards || undefined}
        className={cn('min-w-0 space-y-4', block)}
        aria-labelledby="ai-usage-time"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Heading id="ai-usage-time" className={heading}>
            {t(
              personal
                ? 'aiLanguageAudit.usage.mine.byProvider'
                : 'aiLanguageAudit.usage.byProvider',
            )}
          </Heading>
          <ToggleGroup
            variant="outline"
            size="sm"
            aria-label={t('aiLanguageAudit.usage.groupBy')}
            value={[unit]}
            // Pressing the chosen one again would leave none.
            onValueChange={([next]) => next && setUnit(next as UsageUnit)}
          >
            {USAGE_UNITS.map((value) => (
              <ToggleGroupItem key={value} value={value}>
                {t(`aiLanguageAudit.usage.units.${value}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {series.map(({ label, color }) => (
            <li key={label} className="flex items-center gap-1.5">
              <span className="size-2 rounded-xs" style={{ background: color }} aria-hidden />
              {label}
            </li>
          ))}
        </ul>
        <Suspense fallback={<Skeleton className="h-80" />}>
          {(['questions', 'tokens'] as const).map((measure) => (
            <AiUsageChart
              key={measure}
              title={t(`aiLanguageAudit.usage.measures.${measure}`)}
              measure={measure}
              periods={periods}
              unit={unit}
              series={series}
            />
          ))}
        </Suspense>
      </section>
    </div>
  )
}
