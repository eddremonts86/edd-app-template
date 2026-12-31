import { IconArrowRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Switch } from '@/components/ui/switch'
import { getSettingsNavigation } from '@/modules'
import { useCurrentUser } from '@/modules/users'
import { PageHeader } from '@/shared/ui/PageHeader'
import { setDevtoolsVisibility, useDevtoolsVisibility } from '../hooks/useDevtoolsVisibility'
import { SettingList, SettingRow } from './SettingRow'

export function DevToolsPage() {
  const { t } = useTranslation()
  const { roleKey, can } = useCurrentUser()
  const visible = useDevtoolsVisibility()
  const switchId = useId()
  // Whatever modules add to this section, for whoever may open it.
  const pages = getSettingsNavigation({ t, roleKey, can })
    .filter((section) => section.id === 'system')
    .flatMap((section) => section.items)

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('settings.nav.devTools')}
        description={t('settings.devtools.description')}
      />
      <SettingList>
        <SettingRow
          label={t('settings.devtools.show')}
          description={t('settings.devtools.showDescription')}
          htmlFor={switchId}
        >
          <Switch id={switchId} checked={visible} onCheckedChange={setDevtoolsVisibility} />
        </SettingRow>
        {pages.map(
          (page) =>
            page.url && (
              <Link
                key={page.url}
                to={page.url}
                className="flex items-center justify-between gap-6 rounded-b-lg p-4 text-sm font-medium outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {page.title}
                <IconArrowRight className="size-4" aria-hidden />
              </Link>
            ),
        )}
      </SettingList>
    </div>
  )
}
