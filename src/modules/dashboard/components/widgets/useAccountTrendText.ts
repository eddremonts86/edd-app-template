import { useTranslation } from 'react-i18next'
import type { DashboardStats } from '../../api/dashboard.fn'
import { formatNumber } from '../../model/format'

/** "2 new accounts in the last 7 days, 1 fewer than in the 7 days before." */
export function useAccountTrendText() {
  const { t, i18n } = useTranslation()

  return ({ newThisWeek, newLastWeek }: NonNullable<DashboardStats['users']>) => {
    const difference = newThisWeek - newLastWeek
    const value = formatNumber(Math.abs(difference), i18n.language)
    const accounts = t('dashboard.overview.summary.accounts', {
      count: newThisWeek,
      value: formatNumber(newThisWeek, i18n.language),
    })
    if (difference === 0) return `${accounts}, ${t('dashboard.overview.summary.same')}.`
    if (difference > 0) return `${accounts}, ${t('dashboard.overview.summary.more', { value })}.`
    return `${accounts}, ${t('dashboard.overview.summary.fewer', { value })}.`
  }
}
