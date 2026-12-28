import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/legal/cookies')({
  component: CookiesPage,
})

function CookiesPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'cookie-usage', title: t('docs.pages.cookies.t1') },
    { id: 'cookie-settings', title: t('docs.pages.cookies.t2') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.cookies.t3'), to: '/legal/privacy' },
    { label: t('docs.pages.cookies.t4'), to: '/legal/terms' },
  ]

  return (
    <DocPage
      title={t('docs.pages.cookies.t5')}
      summary={t('docs.pages.cookies.t6')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.cookies.t7')}</p>

      <h2 id="cookie-usage">{t('docs.pages.cookies.t1')}</h2>
      <p>{t('docs.pages.cookies.t8')}</p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.cookies.t9" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.cookies.t10" components={{ c0: <strong /> }} />
        </li>
      </ul>

      <h2 id="cookie-settings">{t('docs.pages.cookies.t2')}</h2>
      <p>{t('docs.pages.cookies.t11')}</p>
      <p>{t('docs.pages.cookies.t12')}</p>
    </DocPage>
  )
}
