import { IconArrowLeft, IconEye, IconPencil } from '@tabler/icons-react'
import { useBlocker } from '@tanstack/react-router'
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
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCurrentUser } from '@/modules/users'
import { cn } from '@/shared/lib/utils'
import type { ActiveSlots, StoredTheme } from '../../api/theme-store.server'
import { useThemeActions } from '../../api/theme.queries'
import { effectiveColors, isReadable } from '../../model/contrast'
import { completeMode, DEFAULT_FONTS, DEFAULT_RADIUS } from '../../model/defaults'
import {
  BRAND_TOKENS,
  type ColorToken,
  type FontKind,
  FONTS,
  type Oklch,
  type Shadow,
  type ShadowLevel,
  THEME_MODES,
  type ThemeMode,
  type ThemeVersion,
} from '../../model/theme'
import { ColorList } from './ColorList'
import { CssExchange } from './CssExchange'
import { NumberSlider } from './NumberSlider'
import { Readability } from './Readability'
import { ShadowEditor } from './ShadowEditor'
import { ThemeHistory } from './ThemeHistory'
import { ThemePreview } from './ThemePreview'

/** Every colour, by where in the app it is seen. */
const COLOR_TABS: Array<{ id: string; groups: Array<{ id: string; tokens: ColorToken[] }> }> = [
  {
    id: 'brand',
    groups: [
      {
        id: 'brand',
        tokens: [
          'primary',
          'primary-foreground',
          'secondary',
          'secondary-foreground',
          'accent',
          'accent-foreground',
          'ring',
        ],
      },
    ],
  },
  {
    id: 'surfaces',
    groups: [
      {
        id: 'surfaces',
        tokens: [
          'background',
          'foreground',
          'card',
          'card-foreground',
          'popover',
          'popover-foreground',
          'muted',
          'muted-foreground',
          'border',
          'input',
        ],
      },
    ],
  },
  {
    id: 'sidebar',
    groups: [
      {
        id: 'sidebar',
        tokens: [
          'sidebar',
          'sidebar-foreground',
          'sidebar-accent',
          'sidebar-accent-foreground',
          'sidebar-primary',
          'sidebar-primary-foreground',
          'sidebar-border',
          'sidebar-ring',
        ],
      },
    ],
  },
  {
    id: 'status',
    groups: [
      {
        id: 'status',
        tokens: [
          'success',
          'success-foreground',
          'warning',
          'warning-foreground',
          'info',
          'info-foreground',
          'destructive',
          'destructive-foreground',
        ],
      },
      { id: 'charts', tokens: ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5'] },
    ],
  },
]
const TABS = [...COLOR_TABS.map((tab) => tab.id), 'shape', 'history', 'css']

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
  const { can } = useCurrentUser()
  const nameId = useId()
  const fontId = useId()

  const modes = THEME_MODES.filter((mode) => theme.applied[mode])
  const [mode, setMode] = useState<ThemeMode>(modes[0]!)
  const [tab, setTab] = useState('brand')
  const [selected, setSelected] = useState<ColorToken | null>('primary')
  const [linked, setLinked] = useState(true)
  // Only matters where the preview does not fit beside the controls.
  const [previewing, setPreviewing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [closing, setClosing] = useState(false)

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

  const dirty = name !== theme.name || JSON.stringify(draft) !== JSON.stringify(theme.draft)
  // Going back to the list is not a navigation, so `closing` covers that one.
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) => dirty && current.pathname !== next.pathname,
    enableBeforeUnload: dirty,
    withResolver: true,
  })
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
    const tokens = linked && BRAND_TOKENS.includes(token) ? BRAND_TOKENS : [token]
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

  return (
    <div className="@container space-y-5">
      <h2 className="sr-only">{theme.name}</h2>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => (dirty ? setClosing(true) : onClose())}>
          <IconArrowLeft aria-hidden /> {t('settings.themes.title')}
        </Button>
        <div className="flex min-w-48 flex-1 items-center gap-1">
          <Input
            id={nameId}
            value={name}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
            className="field-sizing-content w-auto max-w-72 min-w-24 border-transparent bg-transparent text-lg font-semibold shadow-none hover:border-input md:text-lg dark:bg-transparent"
          />
          <Label htmlFor={nameId} className="cursor-pointer p-1 text-muted-foreground">
            <IconPencil className="size-4" aria-hidden />
            <span className="sr-only">{t('settings.themes.name')}</span>
          </Label>
        </div>
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => {
            setName(theme.name)
            setDraft(theme.draft)
            onReload()
          }}
        >
          {t('settings.themes.discard')}
        </Button>
        <Button variant="outline" disabled={!canSave} onClick={() => void save()}>
          {t('settings.themes.saveDraft')}
        </Button>
        {can('themes.publish') && (
          <Button disabled={!canApply} onClick={() => setConfirming(true)}>
            {t('settings.themes.apply')}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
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
        <p role="status" className="text-sm text-muted-foreground">
          {(dirty || unapplied) && t(dirty ? 'settings.themes.unsaved' : 'settings.themes.pending')}
        </p>
        <Button
          size="sm"
          variant={previewing ? 'default' : 'outline'}
          aria-pressed={previewing}
          className="@2xl:hidden"
          onClick={() => setPreviewing(!previewing)}
        >
          <IconEye aria-hidden /> {t('settings.themes.preview')}
        </Button>
      </div>

      <Tabs
        value={tab}
        className="gap-5"
        // On a narrow screen the preview covers the controls; choosing a tab brings them back.
        onValueChange={(next) => {
          setTab(next as string)
          setPreviewing(false)
        }}
      >
        <TabsList variant="line" className="h-auto! w-full flex-wrap justify-start border-b">
          {TABS.map((id) => (
            <TabsTrigger key={id} value={id} className="h-9 flex-none">
              {t(`settings.themes.tab.${id}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="grid gap-6 @2xl:grid-cols-2 @5xl:grid-cols-[28rem_minmax(0,1fr)]">
          <div className={cn('min-w-0 space-y-4', previewing && 'hidden @2xl:block')}>
            {/* The history has nothing to read, but it still has to say why applying is off. */}
            {(tab !== 'history' || !isReadable(draft)) && (
              <Readability
                draft={draft}
                modes={modes}
                mode={mode}
                onMode={setMode}
                onFix={setColor}
              />
            )}
            {COLOR_TABS.map(({ id, groups }) => (
              <TabsContent key={id} value={id} className="space-y-5">
                {groups.map((group) => (
                  <section key={group.id} className="space-y-1">
                    <h3 className={cn('text-sm font-semibold', groups.length === 1 && 'sr-only')}>
                      {t(`settings.themes.group.${group.id}`)}
                    </h3>
                    <ColorList
                      key={mode}
                      tokens={group.tokens}
                      colors={colors}
                      changed={values.colors}
                      selected={selected}
                      linked={linked}
                      onSelect={setSelected}
                      onLinked={setLinked}
                      onChange={setColor}
                    />
                  </section>
                ))}
              </TabsContent>
            ))}
            <TabsContent value="shape" className="space-y-6">
              <section className="space-y-4">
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
                      <Label htmlFor={`${fontId}-${kind}`}>
                        {t(`settings.themes.font.${kind}`)}
                      </Label>
                      <NativeSelect
                        id={`${fontId}-${kind}`}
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
            </TabsContent>
            <TabsContent value="history">
              <ThemeHistory
                history={theme.history}
                mode={mode}
                busy={busy}
                dirty={dirty}
                onRestore={(index) =>
                  actions.restore.mutate({ id: theme.id, updatedAt: seen, index })
                }
              />
            </TabsContent>
            <TabsContent value="css" className="space-y-4">
              <h3 className="text-base font-semibold">{t('settings.themes.css')}</h3>
              <CssExchange draft={draft} modes={modes} onImport={setDraft} />
            </TabsContent>
          </div>

          <section
            aria-label={t('settings.themes.preview')}
            className={cn('min-w-0', !previewing && 'hidden @2xl:block')}
          >
            <div className="sticky top-4">
              {/* Both frames stay loaded, so changing mode does not reload one. */}
              {modes.map((option) => (
                <div key={option} hidden={option !== mode}>
                  <ThemePreview mode={option} draft={draft} />
                </div>
              ))}
            </div>
          </section>
        </div>
      </Tabs>

      <AlertDialog
        open={closing || blocker.status === 'blocked'}
        onOpenChange={(open) => {
          if (open) return
          setClosing(false)
          blocker.reset?.()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('settings.themes.leaveTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('settings.themes.leaveBody', { name: theme.name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('settings.themes.stay')}</AlertDialogCancel>
            <AlertDialogAction onClick={closing ? onClose : blocker.proceed}>
              {t('settings.themes.leave')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
