import { IconDeviceDesktop, IconMoon, IconSun } from '@tabler/icons-react'
import { Suspense, useId } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useCurrentUser } from '@/modules/users'
import { languageNames, setLocale, supportedLanguages } from '@/shared/lib/i18n'
import { useTheme } from '@/shared/providers/theme-context'
import { PageHeader } from '@/shared/ui/PageHeader'
import { ToggleSelector } from '@/shared/ui/selectores/ToggleSelector'
import type { Theme } from '../model'
import { SettingList, SettingRow } from './SettingRow'
import { ThemesPage } from './themes/lazy'

const LANGUAGES = supportedLanguages.map((value) => ({ value, label: languageNames[value] }))

/** How the app looks: what each person picks for themselves, then what everyone gets. */
export function SystemSettings() {
  const { t } = useTranslation()
  const { can } = useCurrentUser()

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('settings.nav.appearance')}
        description={t('settings.appearance.description')}
      />
      {can('themes.read') ? (
        <Suspense fallback={<ForYou />}>
          <ThemesPage>
            <ForYou />
          </ThemesPage>
        </Suspense>
      ) : (
        <ForYou />
      )}
    </div>
  )
}

function ForYou() {
  const { t, i18n } = useTranslation()
  const { theme, setTheme } = useTheme()
  const languageId = useId()

  return (
    <section className="space-y-4">
      <PageHeader
        section
        title={t('settings.appearance.forYou')}
        description={t('settings.appearance.forYouDesc')}
      />
      <SettingList>
        <SettingRow
          label={t('settings.appearance.mode')}
          description={t('settings.appearance.modeDesc')}
        >
          <ToggleSelector
            label={t('settings.appearance.mode')}
            items={[
              { id: 'light', name: t('theme.light'), icon: IconSun },
              { id: 'dark', name: t('theme.dark'), icon: IconMoon },
              { id: 'system', name: t('theme.system'), icon: IconDeviceDesktop },
            ]}
            value={theme}
            onChange={(next) => setTheme(next as Theme)}
          />
        </SettingRow>
        <SettingRow
          label={t('settings.language.title')}
          description={t('settings.appearance.languageDesc')}
          htmlFor={languageId}
        >
          <Select
            items={LANGUAGES}
            value={i18n.language}
            onValueChange={(next) => next && void setLocale(next)}
          >
            <SelectTrigger id={languageId} className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingRow>
      </SettingList>
    </section>
  )
}
