import { useTranslation } from 'react-i18next'
import { Progress } from '@/components/ui/progress'
import { formatNumber } from '../../model/format'

/** Never "100%" beside another part, nor "0%" for someone. */
const formatShare = (share: number) => {
  if (share < 1) return '<1'
  if (share > 99 && share < 100) return '>99'
  return String(Math.round(share))
}

interface BreakdownBarsProps {
  title: string
  /** Count per key. Their sum is 100%. */
  parts: Record<string, number>
  labelFor: (key: string) => string
}

/** The parts of a total, largest first. Parts nobody belongs to are left out. */
export function BreakdownBars({ title, parts, labelFor }: Readonly<BreakdownBarsProps>) {
  const { i18n } = useTranslation()
  const rows = Object.entries(parts)
    .filter(([, value]) => value > 0)
    .sort(([, a], [, b]) => b - a)
  const total = rows.reduce((sum, [, value]) => sum + value, 0)

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium">{title}</h3>
      <ul className="space-y-3">
        {rows.map(([key, value]) => {
          const share = (value / total) * 100
          return (
            <li key={key} className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <span className="truncate">{labelFor(key)}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {formatNumber(value, i18n.language)} ({formatShare(share)}%)
                </span>
              </div>
              {/* The text above says it; the bar only draws it. */}
              <Progress value={share} className="h-1.5" aria-hidden />
            </li>
          )
        })}
      </ul>
    </div>
  )
}
