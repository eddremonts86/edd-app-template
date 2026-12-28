/**
 * The two messages every app built on this template needs.
 *
 * The HTML carries inline styles: e-mail clients strip stylesheets and support
 * no CSS custom properties. The colours are handed in as hex by the caller, so
 * a message matches the app's theme; without them it uses the ones below.
 *
 * Both take the locale so the message matches the language the person chose,
 * and both return plain text as well — a text part is what keeps a message out
 * of a spam folder and readable in a client that refuses HTML.
 */
import i18n from 'i18next'
import type { SupportedLanguage } from '@/shared/lib/i18n/locales'

interface Rendered {
  subject: string
  html: string
  text: string
}

const DEFAULT_COLORS = {
  background: '#f4f4f5',
  foreground: '#18181b',
  card: '#ffffff',
  border: '#e4e4e7',
  primary: '#c2410c',
  primaryForeground: '#ffffff',
  mutedForeground: '#52525b',
}
export type EmailColors = typeof DEFAULT_COLORS

function layout(
  heading: string,
  body: string,
  cta: { label: string; url: string },
  footer: string,
  colors: EmailColors,
) {
  const page = `margin:0;padding:24px;background:${colors.background};font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:${colors.foreground};`
  const card = `max-width:520px;margin:0 auto;background:${colors.card};border-radius:16px;padding:32px;border:1px solid ${colors.border};`
  const button = `display:inline-block;background:${colors.primary};color:${colors.primaryForeground};text-decoration:none;padding:12px 24px;border-radius:9999px;font-weight:600;`
  const muted = `color:${colors.mutedForeground};font-size:13px;line-height:1.6;margin:24px 0 0;`

  return `<!doctype html><html><body style="${page}">
  <div style="${card}">
    <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;">${heading}</h1>
    <p style="margin:0 0 24px;font-size:15px;line-height:1.6;">${body}</p>
    <a href="${cta.url}" style="${button}">${cta.label}</a>
    <p style="${muted}">${footer}</p>
    <p style="${muted}word-break:break-all;">${cta.url}</p>
  </div>
</body></html>`
}

function t(locale: SupportedLanguage, key: string): string {
  return i18n.getFixedT(locale)(key)
}

export function renderVerificationEmail(
  locale: SupportedLanguage,
  url: string,
  colors: EmailColors = DEFAULT_COLORS,
): Rendered {
  const heading = t(locale, 'email.verification.heading')
  const body = t(locale, 'email.verification.body')
  const cta = t(locale, 'email.verification.cta')
  const footer = t(locale, 'email.verification.footer')

  return {
    subject: t(locale, 'email.verification.subject'),
    html: layout(heading, body, { label: cta, url }, footer, colors),
    text: `${heading}\n\n${body}\n\n${url}\n\n${footer}`,
  }
}

export function renderPasswordResetEmail(
  locale: SupportedLanguage,
  url: string,
  colors: EmailColors = DEFAULT_COLORS,
): Rendered {
  const heading = t(locale, 'email.passwordReset.heading')
  const body = t(locale, 'email.passwordReset.body')
  const cta = t(locale, 'email.passwordReset.cta')
  const footer = t(locale, 'email.passwordReset.footer')

  return {
    subject: t(locale, 'email.passwordReset.subject'),
    html: layout(heading, body, { label: cta, url }, footer, colors),
    text: `${heading}\n\n${body}\n\n${url}\n\n${footer}`,
  }
}
