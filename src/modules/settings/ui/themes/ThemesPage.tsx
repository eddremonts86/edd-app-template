import { IconPlus } from '@tabler/icons-react'
import { type ReactNode, useState } from 'react'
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
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { useCurrentUser } from '@/modules/users'
import { PageHeader } from '@/shared/ui/PageHeader'
import type { StoredTheme } from '../../api/theme-store.server'
import { useThemeActions, useThemes } from '../../api/theme.queries'
import { PRESET_IDS } from '../../model/presets'
import { THEME_MODES, type ThemeMode } from '../../model/theme'
import { CreateTheme } from './CreateTheme'
import { ThemeCard } from './ThemeCard'
import { ThemeEditor } from './ThemeEditor'

/** What Default covers: both modes, with nothing changed in either. */
const DEFAULT_VERSION = { light: {}, dark: {} }

/** `children` is the rest of the page: it leads the gallery and steps aside for the editor. */
export function ThemesPage({ children }: Readonly<{ children?: ReactNode }>) {
  const { t } = useTranslation()
  const { data, isLoading, isError, refetch } = useThemes()
  const actions = useThemeActions()
  const { can } = useCurrentUser()
  const [editing, setEditing] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<StoredTheme | null>(null)
  const [creating, setCreating] = useState(false)
  // What was live on arrival leads, and stays put while themes are switched on and off.
  const [leading, setLeading] = useState<Array<string | null> | null>(null)
  if (data && !leading) setLeading(Object.values(data.active))

  if (isLoading || isError || !data) {
    return (
      <div className="space-y-10">
        {children}
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
        ) : (
          <p role="alert">{t('settings.themes.loadError')}</p>
        )}
      </div>
    )
  }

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

  const use = async (id: string | null, modes: ThemeMode[]) => {
    for (const mode of modes) await actions.activate.mutateAsync({ mode, id })
  }
  const copy = (name: string, modes: ThemeMode[], from?: string) =>
    actions.create.mutate({
      name: t('settings.themes.copyOf', { name }).slice(0, 60),
      modes,
      from,
    })
  const busy = actions.activate.isPending || actions.create.isPending || actions.remove.isPending

  const entries = [null, ...data.themes].sort(
    (left, right) =>
      Number(!leading?.includes(left?.id ?? null)) - Number(!leading?.includes(right?.id ?? null)),
  )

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
    <div className="space-y-10">
      {children}
      <section className="space-y-4">
        <PageHeader
          section
          title={t('settings.appearance.forEveryone')}
          description={t('settings.themes.subtitle')}
          actions={
            can('themes.create') && (
              <Button onClick={() => setCreating(true)}>
                <IconPlus aria-hidden /> {t('settings.themes.create')}
              </Button>
            )
          }
        />

        {can('themes.create') && missing.length > 0 && (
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
          {entries.map((theme) => {
            const id = theme?.id ?? null
            const name = theme?.name ?? t('settings.themes.default')
            const version = theme?.applied ?? DEFAULT_VERSION
            return (
              <li key={id ?? 'default'}>
                <ThemeCard
                  name={name}
                  version={version}
                  activeModes={THEME_MODES.filter((mode) => data.active[mode] === id)}
                  busy={busy}
                  // The mutation reports its own failure.
                  onUse={
                    can('themes.publish')
                      ? (modes) => void use(id, modes).catch(() => {})
                      : undefined
                  }
                  onEdit={theme && can('themes.update') ? () => setEditing(theme.id) : undefined}
                  onCopy={
                    can('themes.create')
                      ? () =>
                          copy(
                            name,
                            THEME_MODES.filter((mode) => version[mode]),
                            theme?.id,
                          )
                      : undefined
                  }
                  onDelete={theme && can('themes.delete') ? () => setDeleting(theme) : undefined}
                />
              </li>
            )
          })}
        </ul>
      </section>

      <Sheet open={creating} onOpenChange={setCreating}>
        <SheetContent className="w-full sm:max-w-lg">
          <CreateTheme
            themes={data.themes}
            pending={actions.create.isPending}
            onCreate={(input) =>
              actions.create.mutate(input, {
                onSuccess: ({ id }) => {
                  setCreating(false)
                  if (can('themes.update')) setEditing(id)
                },
              })
            }
          />
        </SheetContent>
      </Sheet>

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
