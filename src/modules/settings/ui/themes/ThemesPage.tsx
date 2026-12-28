import { IconCopy, IconEdit, IconPlus, IconTrash } from '@tabler/icons-react'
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
import { cn } from '@/shared/lib/utils'
import type { StoredTheme } from '../../api/theme-store.server'
import { useThemeActions, useThemes } from '../../api/theme.queries'
import { isReadable, effectiveColors } from '../../model/contrast'
import { PRESET_IDS } from '../../model/presets'
import { oklchToCss, THEME_MODES, type ThemeMode } from '../../model/theme'
import { ThemeEditor } from './ThemeEditor'

const MODE_CHOICES = { both: ['light', 'dark'], light: ['light'], dark: ['dark'] } as const
type ModeChoice = keyof typeof MODE_CHOICES

export function ThemesPage() {
  const { t } = useTranslation()
  const { data, isLoading, isError, refetch } = useThemes()
  const actions = useThemeActions()
  const [editing, setEditing] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<StoredTheme | null>(null)

  if (isLoading) return <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
  if (isError || !data) return <p role="alert">{t('settings.themes.loadError')}</p>

  const current = data.themes.find((theme) => theme.id === editing)
  if (current) {
    return (
      <ThemeEditor
        key={current.id}
        theme={current}
        active={data.active}
        onReload={() => void refetch()}
        onClose={() => setEditing(null)}
      />
    )
  }

  const activate = (mode: ThemeMode, id: string | null) => actions.activate.mutate({ mode, id })

  const missing = PRESET_IDS.filter((id) => !data.themes.some((theme) => theme.id === id))
  const addStarters = async () => {
    for (const preset of missing) {
      await actions.create.mutateAsync({
        name: t(`settings.themes.preset.${preset}`),
        modes: ['light', 'dark'],
        preset,
      })
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">{t('settings.themes.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('settings.themes.subtitle')}</p>
      </div>

      <CreateTheme
        themes={data.themes}
        pending={actions.create.isPending}
        onCreate={(input) =>
          actions.create.mutate(input, { onSuccess: ({ id }) => setEditing(id) })
        }
      />

      {missing.length > 0 && (
        <Button
          variant="outline"
          disabled={actions.create.isPending}
          // The mutation reports its own failure.
          onClick={() => void addStarters().catch(() => {})}
        >
          <IconPlus aria-hidden />
          {t('settings.themes.addStarters', {
            names: missing.map((preset) => t(`settings.themes.preset.${preset}`)).join(', '),
          })}
        </Button>
      )}

      <ul className="grid gap-4 lg:grid-cols-2">
        <li>
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-base">{t('settings.themes.default')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-muted-foreground">{t('settings.themes.defaultDesc')}</p>
              <ActiveBadges modes={THEME_MODES.filter((mode) => !data.active[mode])} />
            </CardContent>
          </Card>
        </li>
        {data.themes.map((theme) => (
          <li key={theme.id}>
            <Card
              className={cn(
                'h-full',
                Object.values(data.active).includes(theme.id) && 'ring-2 ring-primary',
              )}
            >
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2 text-base">
                  <span className="truncate">{theme.name}</span>
                  <Swatches theme={theme} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <ActiveBadges modes={THEME_MODES.filter((m) => data.active[m] === theme.id)} />
                {THEME_MODES.filter((mode) => theme.applied[mode]).map((mode) => (
                  <div key={mode} className="flex items-center gap-3">
                    <Switch
                      id={`${theme.id}-${mode}`}
                      checked={data.active[mode] === theme.id}
                      disabled={
                        actions.activate.isPending ||
                        (data.active[mode] !== theme.id &&
                          !isReadable({ [mode]: theme.applied[mode] }))
                      }
                      onCheckedChange={(on) => activate(mode, on ? theme.id : null)}
                    />
                    <Label htmlFor={`${theme.id}-${mode}`}>
                      {t('settings.themes.useIn', { mode: t(`settings.themes.mode.${mode}`) })}
                    </Label>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button size="sm" onClick={() => setEditing(theme.id)}>
                    <IconEdit aria-hidden /> {t('settings.themes.edit')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={actions.create.isPending}
                    onClick={() =>
                      actions.create.mutate({
                        name: t('settings.themes.copyOf', { name: theme.name }).slice(0, 60),
                        modes: THEME_MODES.filter((mode) => theme.applied[mode]),
                        from: theme.id,
                      })
                    }
                  >
                    <IconCopy aria-hidden /> {t('settings.themes.copy')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={Object.values(data.active).includes(theme.id)}
                    onClick={() => setDeleting(theme)}
                  >
                    <IconTrash aria-hidden /> {t('settings.themes.delete')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('settings.themes.deleteTitle', { name: deleting?.name })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t('settings.themes.deleteBody')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('settings.themes.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleting) actions.remove.mutate({ id: deleting.id })
                setDeleting(null)
              }}
            >
              {t('settings.themes.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/** Says in words which modes a card is live in; the switches alone are easy to miss. */
function ActiveBadges({ modes }: Readonly<{ modes: ThemeMode[] }>) {
  const { t } = useTranslation()
  if (modes.length === 0) return null

  return (
    <div className="flex flex-wrap gap-2">
      {modes.map((mode) => (
        <Badge key={mode}>
          {t('settings.themes.activeIn', { mode: t(`settings.themes.mode.${mode}`) })}
        </Badge>
      ))}
    </div>
  )
}

function Swatches({ theme }: Readonly<{ theme: StoredTheme }>) {
  return (
    <span className="flex shrink-0 gap-1" aria-hidden>
      {THEME_MODES.filter((mode) => theme.applied[mode]).map((mode) => {
        const colors = effectiveColors(mode, theme.applied[mode]!)
        return (
          <span
            key={mode}
            className="flex size-6 items-center justify-center rounded-full border"
            style={{ backgroundColor: oklchToCss(colors.background) }}
          >
            <span
              className="size-3 rounded-full"
              style={{ backgroundColor: oklchToCss(colors.primary) }}
            />
          </span>
        )
      })}
    </span>
  )
}

function CreateTheme({
  themes,
  pending,
  onCreate,
}: Readonly<{
  themes: StoredTheme[]
  pending: boolean
  onCreate: (input: { name: string; modes: ThemeMode[]; from?: string }) => void
}>) {
  const { t } = useTranslation()
  const nameId = useId()
  const modesId = useId()
  const fromId = useId()
  const [name, setName] = useState('')
  const [modes, setModes] = useState<ModeChoice>('both')
  const [from, setFrom] = useState('')

  return (
    <form
      className="flex flex-wrap items-end gap-3 rounded-lg border p-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim()) return
        onCreate({ name, modes: [...MODE_CHOICES[modes]], from: from || undefined })
        setName('')
      }}
    >
      <div className="min-w-48 flex-1 space-y-1">
        <Label htmlFor={nameId}>{t('settings.themes.name')}</Label>
        <Input
          id={nameId}
          value={name}
          maxLength={60}
          required
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor={modesId}>{t('settings.themes.modes')}</Label>
        <NativeSelect
          id={modesId}
          value={modes}
          onChange={(event) => setModes(event.target.value as ModeChoice)}
        >
          {(Object.keys(MODE_CHOICES) as ModeChoice[]).map((choice) => (
            <NativeSelectOption key={choice} value={choice}>
              {t(`settings.themes.mode.${choice}`)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1">
        <Label htmlFor={fromId}>{t('settings.themes.startFrom')}</Label>
        <NativeSelect id={fromId} value={from} onChange={(event) => setFrom(event.target.value)}>
          <NativeSelectOption value="">{t('settings.themes.default')}</NativeSelectOption>
          {themes.map((theme) => (
            <NativeSelectOption key={theme.id} value={theme.id}>
              {theme.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <Button type="submit" disabled={pending}>
        <IconPlus aria-hidden /> {t('settings.themes.create')}
      </Button>
    </form>
  )
}
