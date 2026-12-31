const DAY = 86_400_000

/** When a message arrived, as short as it can be: the time today, the weekday this week, else the date. */
export function shortWhen(iso: string, locale: string, now = new Date()) {
  const date = new Date(iso)
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const age = midnight - date.getTime()
  let format: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
  if (age <= 0) format = { hour: 'numeric', minute: '2-digit' }
  else if (age <= 6 * DAY) format = { weekday: 'short' }
  else if (date.getFullYear() === now.getFullYear()) format = { day: 'numeric', month: 'short' }
  return new Intl.DateTimeFormat(locale, format).format(date)
}
