import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/legal/privacy')({
  component: PrivacyPage,
})

function PrivacyPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'data-collection', title: t('docs.pages.privacy.t1') },
    { id: 'data-usage', title: t('docs.pages.privacy.t2') },
    { id: 'open-source', title: t('docs.pages.privacy.t3') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.privacy.t4'), to: '/legal/terms' },
    { label: t('docs.pages.privacy.t5'), to: '/legal/cookies' },
  ]

  return (
    <DocPage
      title={t('docs.pages.privacy.t6')}
      summary={t('docs.pages.privacy.t7')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.privacy.t8')}</p>

      <h2 id="data-collection">{t('docs.pages.privacy.t1')}</h2>
      <p>{t('docs.pages.privacy.t9')}</p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.privacy.t10" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.privacy.t11" components={{ c0: <strong /> }} />
        </li>
      </ul>

      <h2 id="data-usage">{t('docs.pages.privacy.t2')}</h2>
      <p>{t('docs.pages.privacy.t12')}</p>
      <ul>
        <li>{t('docs.pages.privacy.t13')}</li>
        <li>{t('docs.pages.privacy.t14')}</li>
        <li>{t('docs.pages.privacy.t15')}</li>
      </ul>

      <h2 id="open-source">{t('docs.pages.privacy.t3')}</h2>
      <p>{t('docs.pages.privacy.t16')}</p>
    </DocPage>
  )
}
