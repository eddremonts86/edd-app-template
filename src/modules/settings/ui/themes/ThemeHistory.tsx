import { IconRestore } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { intlLocale } from '@/shared/lib/i18n/locales'
import type { StoredTheme } from '../../api/theme-store.server'
import type { ThemeMode } from '../../model/theme'
import { ThemeThumbnail } from './ThemeThumbnail'

type Entry = StoredTheme['history'][number]

/** Earlier versions, newest first, by the day they were replaced and with how they looked. */
export function ThemeHistory({
  history,
  mode,
  busy,
  dirty,
  onRestore,
}: Readonly<{
  history: Entry[]
  mode: ThemeMode
  busy: boolean
  /** Restoring replaces the draft, so changes not saved yet have to be settled first. */
  dirty: boolean
  onRestore: (index: number) => void
}>) {
  const { t, i18n } = useTranslation()
  const locale = intlLocale(i18n.language)
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'full' })
  // With seconds: two versions within the same minute are common while trying colors.
  const time = new Intl.DateTimeFormat(locale, { timeStyle: 'medium' })

  const days = new Map<string, Array<{ entry: Entry; index: number }>>()
  history.forEach((entry, index) => {
    const key = day.format(new Date(entry.at))
    days.set(key, [...(days.get(key) ?? []), { entry, index }])
  })

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h3 className="text-base font-semibold">{t('settings.themes.history')}</h3>
        <p className="text-sm text-muted-foreground">
          {t(history.length > 0 ? 'settings.themes.historyDesc' : 'settings.themes.historyEmpty')}
        </p>
      </div>
      {history.length > 0 && dirty && (
        <p role="status" className="rounded-lg border bg-muted/40 p-3 text-sm">
          {t('settings.themes.historyDirty')}
        </p>
      )}
      {[...days].map(([date, entries]) => (
        <section key={date} className="space-y-3">
          <h4 className="text-sm font-medium text-muted-foreground first-letter:uppercase">
            {date}
          </h4>
          <Card className="py-0">
            <ul className="divide-y">
              {entries.map(({ entry, index }) => {
                const at = time.format(new Date(entry.at))
                return (
                  <li key={entry.at} className="flex items-center gap-4 p-4">
                    <div className="w-24 shrink-0">
                      <ThemeThumbnail mode={mode} values={entry.version[mode]} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <time dateTime={entry.at} className="block text-sm font-medium tabular-nums">
                        {at}
                      </time>
                      <p className="text-xs wrap-anywhere text-muted-foreground">{entry.by}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy || dirty}
                      aria-label={t('settings.themes.restoreNamed', { time: at })}
                      onClick={() => onRestore(index)}
                    >
                      <IconRestore aria-hidden /> {t('settings.themes.restore')}
                    </Button>
                  </li>
                )
              })}
            </ul>
          </Card>
        </section>
      ))}
    </div>
  )
}
