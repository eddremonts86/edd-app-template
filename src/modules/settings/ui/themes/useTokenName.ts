import { useTranslation } from 'react-i18next'
import type { ColorToken } from '../../model/theme'

/** A colour by what it paints, not by its CSS variable. */
export function useTokenName() {
  const { t } = useTranslation()
  return (token: ColorToken) =>
    token.startsWith('chart-')
      ? t('settings.themes.token.chart', { number: token.slice(-1) })
      : t(`settings.themes.token.${token}`)
}
