import { useTranslation } from 'react-i18next'

/** What a screen shows to a role that cannot use it. */
export function NoAccess() {
  const { t } = useTranslation()
  return (
    <p role="alert" className="text-muted-foreground p-6 text-sm">
      {t('common.noAccess')}
    </p>
  )
}
