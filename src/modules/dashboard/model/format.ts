import { intlLocale } from '@/shared/lib/i18n/locales'

const UNITS = [
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
] as const

/** "3 days ago" up to a month, then the date. */
export function formatRelative(iso: string, language: string, now = Date.now()) {
  const locale = intlLocale(language)
  const date = new Date(iso)
  const seconds = Math.max(0, Math.floor((now - date.getTime()) / 1000))
  if (seconds >= 30 * 86_400) return date.toLocaleDateString(locale, { dateStyle: 'medium' })

  const [unit, size] = UNITS.find(([, length]) => seconds >= length) ?? UNITS[3]
  // "1 day ago", not "yesterday": 40 hours ago is not always yesterday. Seconds may say "now".
  const relative = new Intl.RelativeTimeFormat(locale, {
    numeric: unit === 'second' ? 'auto' : 'always',
  })
  return relative.format(-Math.floor(seconds / size), unit)
}

export const formatNumber = (value: number, language: string) =>
  new Intl.NumberFormat(intlLocale(language)).format(value)

export const formatTime = (iso: string, language: string) =>
  new Date(iso).toLocaleTimeString(intlLocale(language), { timeStyle: 'short' })
