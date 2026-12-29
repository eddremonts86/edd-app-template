import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { StoredTheme } from '../../api/theme-store.server'
import { THEME_MODES, type ThemeMode } from '../../model/theme'
import { ThemeThumbnail } from './ThemeThumbnail'

const MODE_CHOICES = { both: ['light', 'dark'], light: ['light'], dark: ['dark'] } as const
type ModeChoice = keyof typeof MODE_CHOICES

const DEFAULT = 'default'
const CHOICE =
  'cursor-pointer rounded-lg border bg-card p-2 text-sm font-medium text-card-foreground has-data-checked:border-primary has-data-checked:ring-1 has-data-checked:ring-primary'

/** A new theme starts as a copy of one that is seen, not of a name in a list. */
export function CreateTheme({
  themes,
  pending,
  onCreate,
}: Readonly<{
  themes: StoredTheme[]
  pending: boolean
  onCreate: (input: { name: string; modes: ThemeMode[]; from?: string }) => void
}>) {
  const { t } = useTranslation()
  const id = useId()
  const [modes, setModes] = useState<ModeChoice>('both')
  const [from, setFrom] = useState(DEFAULT)
  // Until a name is typed, it follows the theme chosen.
  const [typed, setTyped] = useState<string | null>(null)

  const sources = [
    { id: DEFAULT, name: t('settings.themes.default'), version: {} },
    ...themes.map((theme) => ({ id: theme.id, name: theme.name, version: theme.applied })),
  ] satisfies Array<{ id: string; name: string; version: StoredTheme['applied'] }>
  const source = sources.find((option) => option.id === from) ?? sources[0]!
  const name = typed ?? t('settings.themes.copyOf', { name: source.name }).slice(0, 60)

  return (
    <form
      className="flex max-h-full min-h-0 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim()) return
        onCreate({
          name,
          modes: [...MODE_CHOICES[modes]],
          from: source.id === DEFAULT ? undefined : source.id,
        })
      }}
    >
      <SheetHeader>
        <SheetTitle>{t('settings.themes.create')}</SheetTitle>
        <SheetDescription>{t('settings.themes.createDesc')}</SheetDescription>
      </SheetHeader>
      <div className="min-h-0 space-y-6 overflow-y-auto px-4 py-1">
        <div className="space-y-2">
          <h3 id={`${id}-from`} className="text-sm font-medium">
            {t('settings.themes.startFrom')}
          </h3>
          <RadioGroup
            aria-labelledby={`${id}-from`}
            value={from}
            onValueChange={(value) => setFrom(value as string)}
            className="grid-cols-1 sm:grid-cols-2"
          >
            {sources.map((option) => (
              <label key={option.id} className={CHOICE}>
                <span className="mb-2 grid grid-cols-2 gap-1">
                  {THEME_MODES.map((mode) => (
                    <ThemeThumbnail key={mode} mode={mode} values={option.version[mode]} />
                  ))}
                </span>
                <span className="flex items-center gap-2">
                  <RadioGroupItem value={option.id} />
                  <span className="truncate">{option.name}</span>
                </span>
              </label>
            ))}
          </RadioGroup>
        </div>
        <div className="space-y-2">
          <h3 id={`${id}-modes`} className="text-sm font-medium">
            {t('settings.themes.modesQuestion')}
          </h3>
          <RadioGroup
            aria-labelledby={`${id}-modes`}
            value={modes}
            onValueChange={(value) => setModes(value as ModeChoice)}
            className="flex flex-wrap gap-2"
          >
            {(Object.keys(MODE_CHOICES) as ModeChoice[]).map((choice) => (
              <label key={choice} className={`${CHOICE} flex items-center gap-2 px-3`}>
                <RadioGroupItem value={choice} />
                {t(`settings.themes.mode.${choice}`)}
              </label>
            ))}
          </RadioGroup>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-name`}>{t('settings.themes.name')}</Label>
          <Input
            id={`${id}-name`}
            value={name}
            maxLength={60}
            required
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>
      </div>
      <SheetFooter className="mt-0">
        <Button type="submit" disabled={pending}>
          {t('settings.themes.createAndEdit')}
        </Button>
      </SheetFooter>
    </form>
  )
}
