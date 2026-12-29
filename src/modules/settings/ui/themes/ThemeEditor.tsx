import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import type { ActiveSlots, StoredTheme } from '../../api/theme-store.server'
import { useThemeActions } from '../../api/theme.queries'
import { contrastRatio, fixLightness } from '../../model/color'
import { contrastFailures, effectiveColors, isReadable } from '../../model/contrast'
import { completeMode, DEFAULT_FONTS, DEFAULT_RADIUS } from '../../model/defaults'
import {
  type ColorToken,
  type FontKind,
  FONTS,
  type Oklch,
  oklchToCss,
  type Shadow,
  type ShadowLevel,
  THEME_MODES,
  type ThemeMode,
  type ThemeVersion,
} from '../../model/theme'
import { ColorControl } from './ColorControl'
import { CssExchange } from './CssExchange'
import { NumberSlider } from './NumberSlider'
import { ShadowEditor } from './ShadowEditor'
import { ThemePreview } from './ThemePreview'

/** The brand colour shows up under these names too; linked, they move as one. */
const BRAND: ColorToken[] = ['primary', 'ring', 'sidebar-primary', 'sidebar-ring']

/** A surface and the text written on it sit in the same row. */
const GROUPS: Array<{ id: string; rows: Array<[ColorToken, ColorToken?]> }> = [
  { id: 'brand', rows: [['primary', 'primary-foreground']] },
  {
    id: 'status',
    rows: [
      ['success', 'success-foreground'],
      ['warning', 'warning-foreground'],
      ['info', 'info-foreground'],
    ],
  },
  {
    id: 'surfaces',
    rows: [
      ['background', 'foreground'],
      ['card', 'card-foreground'],
      ['popover', 'popover-foreground'],
    ],
  },
  {
    id: 'soft',
    rows: [
      ['secondary', 'secondary-foreground'],
      ['muted', 'muted-foreground'],
      ['accent', 'accent-foreground'],
      ['destructive', 'destructive-foreground'],
    ],
  },
  {
    id: 'sidebar',
    rows: [
      ['sidebar', 'sidebar-foreground'],
      ['sidebar-primary', 'sidebar-primary-foreground'],
      ['sidebar-accent', 'sidebar-accent-foreground'],
      ['sidebar-border', 'sidebar-ring'],
    ],
  },
  { id: 'lines', rows: [['border', 'input'], ['ring']] },
  { id: 'charts', rows: [['chart-1', 'chart-2'], ['chart-3', 'chart-4'], ['chart-5']] },
]

export function ThemeEditor({
  theme,
  active,
  onReload,
  onClose,
}: Readonly<{
  theme: StoredTheme
  active: ActiveSlots
  onReload: () => void
  onClose: () => void
}>) {
  const { t } = useTranslation()
  const actions = useThemeActions()
  const nameId = useId()
  const linkId = useId()

  const modes = THEME_MODES.filter((mode) => theme.applied[mode])
  const [mode, setMode] = useState<ThemeMode>(modes[0]!)
  const [selected, setSelected] = useState<ColorToken | null>(null)
  const [linked, setLinked] = useState(true)
  const [confirming, setConfirming] = useState(false)

  // The working copy starts over whenever the stored theme changes.
  const [seen, setSeen] = useState(theme.updatedAt)
  const [name, setName] = useState(theme.name)
  const [draft, setDraft] = useState<ThemeVersion>(theme.draft)
  if (seen !== theme.updatedAt) {
    setSeen(theme.updatedAt)
    setName(theme.name)
    setDraft(theme.draft)
  }

  const values = draft[mode] ?? {}
  const colors = effectiveColors(mode, values)
  const failures = contrastFailures(mode, values)

  const dirty = name !== theme.name || JSON.stringify(draft) !== JSON.stringify(theme.draft)
  const unapplied = JSON.stringify(theme.draft) !== JSON.stringify(theme.applied)
  const busy = actions.save.isPending || actions.apply.isPending || actions.restore.isPending
  const canSave = dirty && !!name.trim() && !busy
  const canApply = (dirty || unapplied) && !!name.trim() && isReadable(draft) && !busy

  const setColors = (changes: Partial<Record<ColorToken, Oklch | undefined>>) =>
    setDraft((current) => {
      const next = { ...current[mode]?.colors, ...changes }
      for (const token of Object.keys(next) as ColorToken[]) {
        if (!next[token]) delete next[token]
      }
      return { ...current, [mode]: { ...current[mode], colors: next } }
    })

  const setColor = (token: ColorToken, color: Oklch | undefined) => {
    const tokens = linked && BRAND.includes(token) ? BRAND : [token]
    setColors(Object.fromEntries(tokens.map((key) => [key, color])))
  }

  const save = () => actions.save.mutateAsync({ id: theme.id, updatedAt: seen, name, draft })

  const apply = async () => {
    // Applying takes what is stored, so what is on screen is stored first.
    const updatedAt = dirty ? (await save()).updatedAt : seen
    await actions.apply.mutateAsync({ id: theme.id, updatedAt })
  }

  const setShadows = (changes: Partial<Record<ShadowLevel, Shadow | undefined>>) =>
    setDraft((current) => {
      const next = { ...current[mode]?.shadows, ...changes }
      for (const level of Object.keys(next) as ShadowLevel[]) {
        if (!next[level]) delete next[level]
      }
      return { ...current, [mode]: { ...current[mode], shadows: next } }
    })

  const swatch = (token: ColorToken) => (
    <button
      type="button"
      aria-pressed={selected === token}
      onClick={() => setSelected(selected === token ? null : token)}
      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md border p-2 text-left text-xs hover:bg-accent aria-pressed:border-ring aria-pressed:ring-2 aria-pressed:ring-ring/50"
    >
      <span
        className="size-6 shrink-0 rounded-full border"
        style={{ backgroundColor: oklchToCss(colors[token]) }}
        aria-hidden
      />
      <span className="truncate font-mono">{token}</span>
      {values.colors?.[token] && (
        <span className="ml-auto text-primary" title={t('settings.themes.changed')}>
          •
        </span>
      )}
    </button>
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <Button variant="ghost" onClick={onClose}>
          {t('settings.themes.back')}
        </Button>
        <div className="min-w-48 flex-1 space-y-1">
          <Label htmlFor={nameId}>{t('settings.themes.name')}</Label>
          <Input
            id={nameId}
            value={name}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            setName(theme.name)
            setDraft(theme.draft)
            onReload()
          }}
        >
          {t('settings.themes.discard')}
        </Button>
        <Button variant="secondary" disabled={!canSave} onClick={() => void save()}>
          {t('settings.themes.saveDraft')}
        </Button>
        <Button disabled={!canApply} onClick={() => setConfirming(true)}>
          {t('settings.themes.apply')}
        </Button>
      </div>

      {(dirty || unapplied) && (
        <p className="text-sm text-muted-foreground" role="status">
          {t(dirty ? 'settings.themes.unsaved' : 'settings.themes.pending')}
        </p>
      )}

      <div className="flex gap-2" role="group" aria-label={t('settings.themes.modes')}>
        {modes.map((option) => (
          <Button
            key={option}
            size="sm"
            variant={option === mode ? 'default' : 'outline'}
            aria-pressed={option === mode}
            onClick={() => setMode(option)}
          >
            {t(`settings.themes.mode.${option}`)}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('settings.themes.readability')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {failures.length === 0 && <p>{t('settings.themes.allReadable')}</p>}
          {failures.map((failure) => {
            const fixed = fixLightness(
              colors[failure.front],
              colors[failure.back],
              failure.min,
              colors.background,
            )
            return (
              <div key={`${failure.front}-${failure.back}`} className="flex flex-wrap gap-2">
                <Badge variant={failure.blocks ? 'destructive' : 'secondary'}>
                  {t(failure.blocks ? 'settings.themes.blocking' : 'settings.themes.warning')}
                </Badge>
                <span className="flex-1">
                  {t('settings.themes.ratio', {
                    front: failure.front,
                    back: failure.back,
                    ratio: failure.ratio.toFixed(2),
                    min: failure.min,
                  })}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!fixed}
                  onClick={() => fixed && setColor(failure.front, fixed)}
                >
                  {t('settings.themes.fix')}
                </Button>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Switch id={linkId} checked={linked} onCheckedChange={setLinked} />
        <Label htmlFor={linkId}>{t('settings.themes.linkBrand')}</Label>
      </div>

      {GROUPS.map((group) => (
        <section key={group.id} className="space-y-2">
          <h3 className="text-sm font-semibold">{t(`settings.themes.group.${group.id}`)}</h3>
          {group.rows.map(([back, front]) => (
            <div key={back} className="space-y-2">
              <div className="flex items-center gap-2">
                {swatch(back)}
                {front && swatch(front)}
                <span className="w-14 shrink-0 text-right font-mono text-xs text-muted-foreground">
                  {front?.endsWith('foreground') &&
                    contrastRatio(colors[front], colors[back], colors.background).toFixed(1)}
                </span>
              </div>
              {selected && (selected === back || selected === front) && (
                <ColorControl
                  key={`${mode}-${selected}`}
                  value={colors[selected]}
                  isSet={!!values.colors?.[selected]}
                  onChange={(color) => setColor(selected, color)}
                  onReset={() => setColor(selected, undefined)}
                />
              )}
            </div>
          ))}
        </section>
      ))}

      <section className="space-y-2">
        <NumberSlider
          label={t('settings.themes.radius')}
          value={draft.radius ?? DEFAULT_RADIUS}
          max={2}
          step={0.05}
          onChange={(radius) => setDraft((current) => ({ ...current, radius }))}
        />
        <div className="flex flex-wrap gap-3">
          {(Object.keys(FONTS) as FontKind[]).map((kind) => (
            <div key={kind} className="space-y-1">
              <Label htmlFor={`${linkId}-${kind}`}>{t(`settings.themes.font.${kind}`)}</Label>
              <NativeSelect
                id={`${linkId}-${kind}`}
                value={draft.fonts?.[kind] ?? DEFAULT_FONTS[kind]}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    fonts: { ...current.fonts, [kind]: event.target.value },
                  }))
                }
              >
                {Object.keys(FONTS[kind]).map((font) => (
                  <NativeSelectOption key={font} value={font}>
                    {t(`settings.themes.fontName.${font}`)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">{t('settings.themes.shadows')}</h3>
        <ShadowEditor
          key={mode}
          shadows={completeMode(mode, values).shadows}
          changed={values.shadows ?? {}}
          onChange={setShadows}
        />
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">{t('settings.themes.preview')}</h3>
        <div className="grid gap-3 2xl:grid-cols-2">
          {modes.map((option) => (
            <ThemePreview key={option} mode={option} draft={draft} />
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">{t('settings.themes.css')}</h3>
        <CssExchange draft={draft} modes={modes} onImport={setDraft} />
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">{t('settings.themes.history')}</h3>
        {theme.history.length === 0 && (
          <p className="text-sm text-muted-foreground">{t('settings.themes.historyEmpty')}</p>
        )}
        <ul className="space-y-1">
          {theme.history.map((entry, index) => (
            <li key={entry.at} className="flex flex-wrap items-center gap-3 text-sm">
              <span className="flex-1">
                {t('settings.themes.replaced', {
                  date: new Date(entry.at).toLocaleString(),
                  by: entry.by,
                })}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={busy || dirty}
                onClick={() => actions.restore.mutate({ id: theme.id, updatedAt: seen, index })}
              >
                {t('settings.themes.restore')}
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('settings.themes.applyTitle', { name })}</AlertDialogTitle>
            <AlertDialogDescription>
              {modes.map((option) => (
                <span key={option} className="block">
                  {t(
                    active[option] === theme.id
                      ? 'settings.themes.applyLive'
                      : 'settings.themes.applyIdle',
                    { mode: t(`settings.themes.mode.${option}`) },
                  )}
                </span>
              ))}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('settings.themes.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirming(false)
                // The mutation reports its own failure.
                void apply().catch(() => {})
              }}
            >
              {t('settings.themes.apply')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
