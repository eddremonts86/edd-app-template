import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { hexToOklch, inSrgb, oklchToHex } from '../../model/color'
import type { Oklch } from '../../model/theme'
import { NumberSlider } from './NumberSlider'

/** One colour, as lightness, chroma and hue, or typed in as hex. */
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
  const hexId = useId()
  // Only what is being typed; otherwise the field follows the colour.
  const [typed, setTyped] = useState<string | null>(null)

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <NumberSlider
        label={t('settings.themes.lightness')}
        value={value.l}
        max={1}
        step={0.005}
        onChange={(l) => onChange({ ...value, l })}
      />
      <NumberSlider
        label={t('settings.themes.chroma')}
        value={value.c}
        max={0.4}
        step={0.005}
        onChange={(c) => onChange({ ...value, c })}
      />
      <NumberSlider
        label={t('settings.themes.hue')}
        value={value.h}
        max={360}
        step={1}
        onChange={(h) => onChange({ ...value, h })}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Label htmlFor={hexId}>{t('settings.themes.hex')}</Label>
        <Input
          id={hexId}
          className="w-28 font-mono"
          value={typed ?? oklchToHex(value)}
          onChange={(event) => {
            setTyped(event.target.value)
            const color = hexToOklch(event.target.value)
            if (color) onChange({ ...color, alpha: value.alpha })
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
