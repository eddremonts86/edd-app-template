import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { shadowToCss, SHADOW_LEVELS, type Shadow, type ShadowLevel } from '../../model/theme'
import { ColorControl } from './ColorControl'
import { NumberSlider } from './NumberSlider'

const tidy = (value: number) => Number(value.toFixed(3))

export function ShadowEditor({
  shadows,
  changed,
  onChange,
}: Readonly<{
  shadows: Record<ShadowLevel, Shadow>
  changed: Partial<Record<ShadowLevel, Shadow | undefined>>
  onChange: (changes: Partial<Record<ShadowLevel, Shadow | undefined>>) => void
}>) {
  const { t } = useTranslation()
  const [level, setLevel] = useState<ShadowLevel>('default')
  const shadow = shadows[level]
  const update = (part: Partial<Shadow>) => onChange({ [level]: { ...shadow, ...part } })

  /** Every level at once, keeping the steps between them. */
  const scale = (factor: number) =>
    onChange(
      Object.fromEntries(
        SHADOW_LEVELS.map((name) => {
          const { color, blur } = shadows[name]
          const alpha = tidy(Math.min(1, (color.alpha ?? 1) * factor))
          return [
            name,
            {
              ...shadows[name],
              blur: tidy(Math.min(200, blur * factor)),
              color: { ...color, alpha },
            },
          ]
        }),
      ),
    )

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => scale(0.8)}>
          {t('settings.themes.softer')}
        </Button>
        <Button size="sm" variant="outline" onClick={() => scale(1.25)}>
          {t('settings.themes.stronger')}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            onChange(Object.fromEntries(SHADOW_LEVELS.map((name) => [name, undefined])))
          }
        >
          {t('settings.themes.resetShadows')}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('settings.themes.shadows')}>
        {SHADOW_LEVELS.map((name) => (
          <Button
            key={name}
            size="sm"
            variant={name === level ? 'default' : 'outline'}
            aria-pressed={name === level}
            onClick={() => setLevel(name)}
          >
            {name === 'default' ? 'shadow' : `shadow-${name}`}
          </Button>
        ))}
      </div>
      <div className="space-y-3 rounded-lg border p-4">
        <div
          className="mx-auto h-16 w-40 rounded-lg border bg-card"
          style={{ boxShadow: shadowToCss(shadow) }}
          aria-hidden
        />
        <NumberSlider
          label={t('settings.themes.offsetX')}
          value={shadow.x}
          min={-40}
          max={40}
          step={1}
          onChange={(x) => update({ x })}
        />
        <NumberSlider
          label={t('settings.themes.offsetY')}
          value={shadow.y}
          min={-40}
          max={40}
          step={1}
          onChange={(y) => update({ y })}
        />
        <NumberSlider
          label={t('settings.themes.blur')}
          value={shadow.blur}
          max={100}
          step={1}
          onChange={(blur) => update({ blur })}
        />
        <NumberSlider
          label={t('settings.themes.spread')}
          value={shadow.spread}
          min={-40}
          max={40}
          step={1}
          onChange={(spread) => update({ spread })}
        />
        <NumberSlider
          label={t('settings.themes.opacity')}
          value={shadow.color.alpha ?? 1}
          max={1}
          step={0.01}
          onChange={(alpha) => update({ color: { ...shadow.color, alpha } })}
        />
      </div>
      <ColorControl
        value={shadow.color}
        isSet={!!changed[level]}
        onChange={(color) => update({ color })}
        onReset={() => onChange({ [level]: undefined })}
      />
    </div>
  )
}
