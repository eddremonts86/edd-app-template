import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/support/examples')({
  component: ExamplesPage,
})

function ExamplesPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'saas-skeleton', title: t('docs.pages.examples.t1') },
    { id: 'visual-preview', title: t('docs.pages.examples.t2') },
    { id: 'landing-layouts', title: t('docs.pages.examples.t3') },
    { id: 'internal-tools', title: t('docs.pages.examples.t4') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.examples.t5'), to: '/support/guides' },
    { label: t('docs.pages.examples.t6'), to: '/support/faq' },
  ]

  return (
    <DocPage
      title={t('docs.pages.examples.t7')}
      summary={t('docs.pages.examples.t8')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.examples.t9')}</p>

      <h2 id="saas-skeleton">{t('docs.pages.examples.t1')}</h2>
      <p>{t('docs.pages.examples.t10')}</p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.examples.t11" components={{ c0: <strong />, c1: <code /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.examples.t12" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.examples.t13" components={{ c0: <strong /> }} />
        </li>
      </ul>

      <h2 id="visual-preview">{t('docs.pages.examples.t2')}</h2>
      <p>{t('docs.pages.examples.t14')}</p>

      <div className="not-prose my-6 rounded-2xl overflow-hidden border border-border/40 shadow-md">
        <img
          src="/clean_dashboard_mockup.png"
          alt={t('docs.pages.examples.t15')}
          className="w-full object-cover"
        />
        <div className="bg-muted/40 px-4 py-2 border-t border-border/30 text-center">
          <span className="text-xs text-muted-foreground font-medium">
            {t('docs.pages.examples.t15')}
          </span>
        </div>
      </div>

      <h2 id="landing-layouts">{t('docs.pages.examples.t3')}</h2>
      <p>{t('docs.pages.examples.t16')}</p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.examples.t17" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.examples.t18" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.examples.t19" components={{ c0: <strong /> }} />
        </li>
      </ul>

      <h2 id="internal-tools">{t('docs.pages.examples.t4')}</h2>
      <p>{t('docs.pages.examples.t20')}</p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.examples.t21" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.examples.t22" components={{ c0: <strong /> }} />
        </li>
      </ul>
    </DocPage>
  )
}
