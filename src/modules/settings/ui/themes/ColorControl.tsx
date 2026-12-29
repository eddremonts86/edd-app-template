import { type CSSProperties, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { cn } from '@/shared/lib/utils'
import { contrastRatio, hexToOklch, inSrgb, maxChroma, oklchToHex } from '../../model/color'
import { type Oklch, oklchToCss } from '../../model/theme'

const WHITE = { l: 1, c: 0, h: 0 }
const BLACK = { l: 0, c: 0, h: 0 }
const RAINBOW = Array.from({ length: 13 }, (_, step) => ({ l: 0.7, c: 0.13, h: step * 30 }))
const LIGHTS = Array.from({ length: 11 }, (_, step) => step / 10)

/** One colour: which one, how light and how vivid, each on a bar painted with what it does. */
export function ColorControl({
  value,
  isSet,
  onChange,
  onReset,
}: Readonly<{
  value: Oklch
  isSet: boolean
  onChange: (value: Oklch) => void
  onReset: () => void
}>) {
  const { t } = useTranslation()
  const pickerId = useId()
  const hexId = useId()
  // Only what is being typed; otherwise the field follows the colour.
  const [typed, setTyped] = useState<string | null>(null)
  // Very light and very dark colours cannot be vivid. What was asked for is kept while the
  // other bars move, so passing through white does not wash the colour out.
  const [asked, setAsked] = useState<{ c: number; shown: Oklch } | null>(null)

  const { l, c, h } = value
  const hex = oklchToHex(value)
  const opaque = { l, c, h }
  const most = maxChroma(l, h)
  const wanted =
    asked && asked.shown.l === l && asked.shown.c === c && asked.shown.h === h ? asked.c : c

  const setHex = (next: string) => {
    const color = hexToOklch(next)
    if (color) onChange({ ...color, alpha: value.alpha })
  }
  const move = (to: { l?: number; h?: number }) => {
    const next = { ...value, ...to }
    next.c = Math.min(wanted, maxChroma(next.l, next.h))
    setAsked({ c: wanted, shown: next })
    onChange(next)
  }

  return (
    <div className="space-y-5 rounded-lg border p-4">
      <div className="relative">
        <Input
          id={pickerId}
          type="color"
          className="h-16 cursor-pointer p-1 [&::-moz-color-swatch]:rounded-sm [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-sm [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
          value={hex}
          onChange={(event) => setHex(event.target.value)}
        />
        {/* Written on the colour itself, in whichever of the two reads better there. */}
        <div
          className={cn(
            'pointer-events-none absolute inset-0 flex items-center justify-between px-5',
            contrastRatio(WHITE, opaque) >= contrastRatio(BLACK, opaque)
              ? 'text-white'
              : 'text-black',
          )}
        >
          <span aria-hidden className="text-xl font-semibold">
            Aa
          </span>
          <Label htmlFor={pickerId}>{t('settings.themes.pick')}</Label>
        </div>
      </div>

      <ColorBar
        label={t('settings.themes.hue')}
        colors={RAINBOW}
        value={h}
        max={360}
        onChange={(next) => move({ h: next })}
      />
      <ColorBar
        label={t('settings.themes.lightness')}
        ends={[t('settings.themes.dark'), t('settings.themes.light')]}
        colors={LIGHTS.map((light) => ({ l: light, c: Math.min(wanted, maxChroma(light, h)), h }))}
        value={l * 100}
        max={100}
        onChange={(next) => move({ l: next / 100 })}
      />
      <ColorBar
        label={t('settings.themes.chroma')}
        ends={[t('settings.themes.muted'), t('settings.themes.vivid')]}
        colors={[
          { l, c: 0, h },
          { l, c: most, h },
        ]}
        value={most ? Math.min(100, (c / most) * 100) : 0}
        max={100}
        onChange={(next) => onChange({ ...value, c: Number(((next / 100) * most).toFixed(4)) })}
      />

      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={hexId} className="sr-only">
          {t('settings.themes.hex')}
        </Label>
        <Input
          id={hexId}
          className="w-28 font-mono"
          value={typed ?? hex}
          onChange={(event) => {
            setTyped(event.target.value)
            setHex(event.target.value)
          }}
          onBlur={() => setTyped(null)}
        />
        <Button variant="ghost" size="sm" disabled={!isSet} onClick={onReset}>
          {t('settings.themes.reset')}
        </Button>
      </div>
      {!inSrgb(value) && (
        <p className="text-xs text-muted-foreground">{t('settings.themes.outOfSrgb')}</p>
      )}
    </div>
  )
}

function ColorBar({
  label,
  ends,
  colors,
  value,
  max,
  onChange,
}: Readonly<{
  label: string
  ends?: [string, string]
  /** What the bar gives from one end to the other, evenly spaced. */
  colors: Oklch[]
  value: number
  max: number
  onChange: (value: number) => void
}>) {
  const labelId = useId()
  return (
    <div className="space-y-2">
      <span id={labelId} className="block text-sm font-medium">
        {label}
      </span>
      <Slider
        aria-labelledby={labelId}
        // ds-allow: the bar is painted with the colors being edited.
        style={
          {
            '--bar': `linear-gradient(to right, ${colors.map(oklchToCss).join(', ')})`,
          } as CSSProperties
        }
        className="[&_[data-slot=slider-range]]:bg-transparent [&_[data-slot=slider-thumb]]:size-6 [&_[data-slot=slider-thumb]]:border-4 [&_[data-slot=slider-thumb]]:border-white [&_[data-slot=slider-thumb]]:bg-transparent [&_[data-slot=slider-thumb]]:outline [&_[data-slot=slider-thumb]]:outline-black/50 [&_[data-slot=slider-track]]:h-4! [&_[data-slot=slider-track]]:bg-(image:--bar)"
        value={[value]}
        max={max}
        step={1}
        onValueChange={(next) => onChange(Array.isArray(next) ? next[0]! : (next as number))}
      />
      {ends && (
        <div aria-hidden className="flex justify-between text-xs text-muted-foreground">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      )}
    </div>
  )
}
