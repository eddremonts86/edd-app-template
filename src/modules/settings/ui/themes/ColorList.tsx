import { IconChevronDown } from '@tabler/icons-react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { contrastRatio, oklchToHex } from '../../model/color'
import {
  BRAND_TOKENS,
  type ColorToken,
  type ModeValues,
  type Oklch,
  oklchToCss,
} from '../../model/theme'
import { ColorControl } from './ColorControl'
import { useTokenName } from './useTokenName'

/** What a text colour is written on, or null for a colour that is not text. */
const surfaceOf = (token: ColorToken) =>
  token === 'foreground'
    ? 'background'
    : token.endsWith('-foreground')
      ? (token.replace('-foreground', '') as ColorToken)
      : null

/** Colours by the name of what they paint; pressing one opens its control in place. */
export function ColorList({
  tokens,
  colors,
  changed,
  selected,
  linked,
  onSelect,
  onLinked,
  onChange,
}: Readonly<{
  tokens: ColorToken[]
  colors: Record<ColorToken, Oklch>
  changed: ModeValues['colors']
  selected: ColorToken | null
  linked: boolean
  onSelect: (token: ColorToken | null) => void
  onLinked: (linked: boolean) => void
  onChange: (token: ColorToken, color: Oklch | undefined) => void
}>) {
  const { t } = useTranslation()
  const tokenName = useTokenName()
  const linkId = useId()

  const hint = (token: ColorToken) => {
    const surface = surfaceOf(token)
    if (!surface) return token.startsWith('chart-') ? null : t(`settings.themes.hint.${token}`)
    const ratio = contrastRatio(colors[token], colors[surface], colors.background)
    return t(ratio < 4.5 ? 'settings.themes.contrastLow' : 'settings.themes.contrastGood', {
      ratio: ratio.toFixed(1),
    })
  }

  return (
    <ul className="divide-y">
      {tokens.map((token) => (
        <li key={token}>
          <Collapsible
            open={selected === token}
            onOpenChange={(open) => onSelect(open ? token : null)}
          >
            <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-3 rounded-md px-2 py-2.5 text-left outline-none hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <span
                className="size-7 shrink-0 rounded-full border"
                // ds-allow: the color being edited lives in the database.
                style={{ backgroundColor: oklchToCss(colors[token]) }}
                aria-hidden
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">
                  {tokenName(token)}
                  {changed?.[token] && (
                    <span className="ml-2 text-xs font-normal text-primary">
                      {t('settings.themes.changed')}
                    </span>
                  )}
                </span>
                <span className="block text-xs text-muted-foreground">{hint(token)}</span>
              </span>
              <span className="font-mono text-xs text-muted-foreground uppercase">
                {oklchToHex(colors[token])}
              </span>
              <IconChevronDown
                className="size-4 shrink-0 text-muted-foreground transition-transform group-data-panel-open:rotate-180"
                aria-hidden
              />
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-3 px-2 pb-4">
              <ColorControl
                value={colors[token]}
                isSet={!!changed?.[token]}
                onChange={(color) => onChange(token, color)}
                onReset={() => onChange(token, undefined)}
              />
              {BRAND_TOKENS.includes(token) && (
                <div className="flex items-center gap-3">
                  <Switch id={linkId} checked={linked} onCheckedChange={onLinked} />
                  <Label htmlFor={linkId}>{t('settings.themes.linkBrand')}</Label>
                </div>
              )}
            </CollapsibleContent>
          </Collapsible>
        </li>
      ))}
    </ul>
  )
}
