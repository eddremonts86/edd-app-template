import { createRootRoute } from '@tanstack/react-router'
import { NotFoundPage } from '@/components/composite/NotFoundPage'
import { buildThemeCss, getActiveThemeFn } from '@/modules/settings'
import { resolveLocale } from '@/shared/lib/i18n/resolve-locale'
import { initSentry } from '@/shared/lib/sentry'
import { THEME_INIT_SCRIPT } from '@/shared/providers/theme-context'
import appCss from '@/shared/styles/globals.css?url'
import { RootDocument, RootErrorBoundary } from './-root-components'

// Initialize Sentry
initSentry()

export const Route = createRootRoute({
  // Read on the server from the request cookie and on the client from
  // document.cookie — same value either way, so hydration matches.
  beforeLoad: () => ({ locale: resolveLocale() }),

  // Kept until the router is invalidated: switching a theme on does that, and
  // everyone else picks it up on their next page load.
  loader: () => getActiveThemeFn(),
  staleTime: Number.POSITIVE_INFINITY,

  // `?theme=default` is the way back in when a theme leaves a page unreadable.
  head: ({ loaderData, match }) => ({
    styles:
      loaderData && (match.search as { theme?: string }).theme !== 'default'
        ? [{ children: buildThemeCss(loaderData) }]
        : [],
    scripts: [{ children: THEME_INIT_SCRIPT }],
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'edd App Template',
      },
      {
        name: 'description',
        content: 'Reusable starting point for edd SaaS, landing, and web applications',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'icon', sizes: '48x48', href: '/favicon.ico' },
      { rel: 'apple-touch-icon', href: '/logo192.png' },
    ],
  }),

  shellComponent: RootDocument,
  errorComponent: RootErrorBoundary,
  notFoundComponent: NotFoundPage,
})
