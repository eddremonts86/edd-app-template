import { IconCheck, IconChevronDown } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { fixLightness } from '../../model/color'
import { contrastFailures, effectiveColors } from '../../model/contrast'
import type { ColorToken, Oklch, ThemeMode, ThemeVersion } from '../../model/theme'
import { useTokenName } from './useTokenName'

/**
 * One line, all well or not: it changes while a color bar is being dragged, and anything
 * taller would move that bar away from the pointer. It opens onto the failed checks.
 */
export function Readability({
  draft,
  modes,
  mode,
  onMode,
  onFix,
}: Readonly<{
  draft: ThemeVersion
  modes: ThemeMode[]
  mode: ThemeMode
  onMode: (mode: ThemeMode) => void
  onFix: (token: ColorToken, color: Oklch) => void
}>) {
  const { t } = useTranslation()
  const tokenName = useTokenName()
  const colors = effectiveColors(mode, draft[mode] ?? {})
  const failures = contrastFailures(mode, draft[mode] ?? {})
  // Applying needs every mode to pass, so the one out of sight has to speak up too.
  const others = modes
    .filter((other) => other !== mode)
    .map((other) => ({
      mode: other,
      count: contrastFailures(other, draft[other] ?? {}).filter((failure) => failure.blocks).length,
    }))
    .filter((other) => other.count > 0)

  if (failures.length === 0 && others.length === 0) {
    return (
      <div className="flex h-7 items-center">
        <Badge variant="success">
          <IconCheck className="mr-1 size-3.5" aria-hidden /> {t('settings.themes.allReadable')}
        </Badge>
      </div>
    )
  }

  const number = others.reduce((sum, other) => sum + other.count, failures.length)
  const blocks = others.length > 0 || failures.some((failure) => failure.blocks)

  return (
    <Collapsible className="space-y-3">
      <CollapsibleTrigger className="group flex h-7 cursor-pointer items-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <Badge variant={blocks ? 'destructive' : 'warning'}>
          {t('settings.themes.unreadable', { number })}
          <IconChevronDown
            className="ml-1 size-3.5 transition-transform group-data-panel-open:rotate-180"
            aria-hidden
          />
        </Badge>
      </CollapsibleTrigger>
      <CollapsibleContent
        render={<ul />}
        className="space-y-3 rounded-lg border bg-card p-4 text-sm text-card-foreground"
      >
        {failures.map((failure) => {
          const fixed = fixLightness(
            colors[failure.front],
            colors[failure.back],
            failure.min,
            colors.background,
          )
          return (
            <li
              key={`${failure.front}-${failure.back}`}
              className="flex flex-wrap items-center gap-2"
            >
              <Badge variant={failure.blocks ? 'destructive' : 'secondary'}>
                {t(failure.blocks ? 'settings.themes.blocking' : 'settings.themes.warning')}
              </Badge>
              <span className="min-w-40 flex-1">
                {t('settings.themes.ratio', {
                  front: tokenName(failure.front),
                  back: tokenName(failure.back),
                  ratio: failure.ratio.toFixed(2),
                  min: failure.min,
                })}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={!fixed}
                onClick={() => fixed && onFix(failure.front, fixed)}
              >
                {t('settings.themes.fix')}
              </Button>
            </li>
          )
        })}
        {others.map((other) => (
          <li key={other.mode}>
            <Button size="sm" variant="outline" onClick={() => onMode(other.mode)}>
              {t('settings.themes.otherMode', {
                mode: t(`settings.themes.mode.${other.mode}`),
                number: other.count,
              })}
            </Button>
          </li>
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}
