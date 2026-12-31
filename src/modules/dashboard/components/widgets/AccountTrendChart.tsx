import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { intlLocale } from '@/shared/lib/i18n/locales'
import { DAY_MS } from '../../model/stats'

// Recharts writes its own grey on the text, too faint on a dark card.
const AXIS_TEXT = { fill: 'var(--muted-foreground)' }

interface AccountTrendChartProps {
  /** Per 24 hours, the latest first. */
  newByDay: number[]
  asOf: string
  label: string
}

export default function AccountTrendChart({
  newByDay,
  asOf,
  label,
}: Readonly<AccountTrendChartProps>) {
  const { t, i18n } = useTranslation()
  const locale = intlLocale(i18n.language)
  const end = new Date(asOf).getTime()
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' })
  const moment = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })

  const bars = newByDay
    .map((accounts, index) => ({
      accounts,
      day: day.format(end - index * DAY_MS),
      range: moment.formatRange(end - (index + 1) * DAY_MS, end - index * DAY_MS),
      // The week in question is strong, the one it is compared with is pale.
      fillOpacity: index < 7 ? 1 : 0.35,
    }))
    .reverse()

  return (
    <ChartContainer
      config={{ accounts: { label: t('dashboard.overview.trend.title'), color: 'var(--primary)' } }}
      className="flex-1"
      role="img"
      aria-label={label}
    >
      <BarChart
        data={bars}
        accessibilityLayer={false}
        margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="day"
          tick={AXIS_TEXT}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={16}
        />
        <YAxis
          tick={AXIS_TEXT}
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          width="auto"
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(_label, payload) => payload?.[0]?.payload?.range}
            />
          }
        />
        <Bar dataKey="accounts" fill="var(--color-accounts)" radius={4} isAnimationActive={false} />
      </BarChart>
    </ChartContainer>
  )
}
