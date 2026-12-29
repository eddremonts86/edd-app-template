import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { type ChartConfig, ChartContainer, ChartTooltip } from '@/components/ui/chart'
import { intlLocale } from '@/shared/lib/i18n/locales'
import type { UsagePeriod, UsageUnit } from '../model/ai-usage'

// Recharts writes its own grey on the text, too faint on a dark card.
const AXIS_TEXT = { fill: 'var(--muted-foreground)' }

const AXIS_FORMAT: Record<UsageUnit, Intl.DateTimeFormatOptions> = {
  day: { day: 'numeric', month: 'short' },
  week: { day: 'numeric', month: 'short' },
  month: { month: 'short' },
  year: { year: 'numeric' },
}
const FULL_FORMAT: Record<UsageUnit, Intl.DateTimeFormatOptions> = {
  day: { dateStyle: 'medium' },
  week: { dateStyle: 'medium' },
  month: { month: 'long', year: 'numeric' },
  year: { year: 'numeric' },
}

interface AiUsageChartProps {
  title: string
  measure: 'questions' | 'tokens'
  periods: UsagePeriod[]
  unit: UsageUnit
  /** Label and colour of each figure of a period. */
  series: Array<{ label: string; color: string }>
}

/** One measure over time, stacked by provider. Two measures are two charts: never two scales. */
export default function AiUsageChart({
  title,
  measure,
  periods,
  unit,
  series,
}: Readonly<AiUsageChartProps>) {
  const { t, i18n } = useTranslation()
  const locale = intlLocale(i18n.language)
  const short = new Intl.DateTimeFormat(locale, { ...AXIS_FORMAT[unit], timeZone: 'UTC' })
  const long = new Intl.DateTimeFormat(locale, { ...FULL_FORMAT[unit], timeZone: 'UTC' })
  const number = new Intl.NumberFormat(locale)
  const compact = new Intl.NumberFormat(locale, { notation: 'compact' })
  const name = (start: Date) =>
    unit === 'week'
      ? t('aiLanguageAudit.usage.weekOf', { date: long.format(start) })
      : long.format(start)
  const config: ChartConfig = Object.fromEntries(
    series.map(({ label, color }, index) => [`s${index}`, { label, color }]),
  )

  return (
    <figure className="min-w-0 space-y-2">
      <figcaption className="text-xs text-muted-foreground">{title}</figcaption>
      <ChartContainer config={config} className="aspect-auto h-36 w-full" aria-hidden>
        <BarChart
          data={periods}
          accessibilityLayer={false}
          margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
          maxBarSize={32}
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey={(period: UsagePeriod) => short.format(period.start)}
            tick={AXIS_TEXT}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={16}
          />
          <YAxis
            tick={AXIS_TEXT}
            tickFormatter={(value: number) => compact.format(value)}
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tickCount={3}
            // The same for both charts, so that their bars line up.
            width={56}
          />
          <ChartTooltip
            content={({ active, payload }) => {
              const period = payload?.[0]?.payload as UsagePeriod | undefined
              if (!active || !period) return null
              return (
                <div className="space-y-1.5 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
                  <p className="font-medium">{name(period.start)}</p>
                  {series.map(({ label, color }, index) => (
                    <p key={label} className="flex items-center gap-2">
                      <span className="size-2 rounded-xs" style={{ background: color }} />
                      <span className="text-muted-foreground">{label}</span>
                      <span className="ml-auto pl-4 tabular-nums">
                        {number.format(period[measure][index] ?? 0)}
                      </span>
                    </p>
                  ))}
                </div>
              )
            }}
          />
          {series.map(({ label }, index) => (
            <Bar
              key={label}
              name={label}
              dataKey={(period: UsagePeriod) => period[measure][index]}
              stackId="providers"
              fill={`var(--color-s${index})`}
              stroke="var(--background)"
              strokeWidth={1}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ChartContainer>
      {/* The same figures for whoever cannot see or hover the bars. */}
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">{t('aiLanguageAudit.usage.period')}</th>
            {series.map(({ label }) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {periods.map((period) => (
            <tr key={period.start.getTime()}>
              <th scope="row">{name(period.start)}</th>
              {series.map(({ label }, index) => (
                <td key={label}>{number.format(period[measure][index] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
