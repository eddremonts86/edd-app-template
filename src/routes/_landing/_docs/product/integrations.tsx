import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/product/integrations')({
  component: IntegrationsPage,
})

function IntegrationsPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'principles', title: t('docs.pages.integrations.t1') },
    { id: 'categories', title: t('docs.pages.integrations.t2') },
    { id: 'implementation', title: t('docs.pages.integrations.t3') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.integrations.t4'), to: '/starter/architecture' },
    { label: t('docs.pages.integrations.t5'), to: '/product/roadmap' },
  ]

  return (
    <DocPage
      title={t('docs.pages.integrations.t6')}
      summary={t('docs.pages.integrations.t7')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.integrations.t8')}</p>

      <h2 id="principles">{t('docs.pages.integrations.t1')}</h2>
      <p>{t('docs.pages.integrations.t9')}</p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.integrations.t10" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.integrations.t11"
            components={{ c0: <strong />, c1: <code /> }}
          />
        </li>
        <li>
          <Trans i18nKey="docs.pages.integrations.t12" components={{ c0: <strong /> }} />
        </li>
      </ul>

      <h2 id="categories">{t('docs.pages.integrations.t2')}</h2>
      <p>{t('docs.pages.integrations.t13')}</p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.integrations.t14" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.integrations.t15" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.integrations.t16" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.integrations.t17" components={{ c0: <strong /> }} />
        </li>
      </ul>

      <h2 id="implementation">{t('docs.pages.integrations.t3')}</h2>
      <p>{t('docs.pages.integrations.t18')}</p>
      <ol>
        <li>
          <Trans i18nKey="docs.pages.integrations.t19" components={{ c0: <code /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.integrations.t20" components={{ c0: <code /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.integrations.t21" components={{ c0: <code /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.integrations.t22" components={{ c0: <code /> }} />
        </li>
      </ol>
    </DocPage>
  )
}
