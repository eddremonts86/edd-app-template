import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/product/roadmap')({
  component: RoadmapPage,
})

function RoadmapPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'near-term', title: t('docs.pages.roadmap.t1') },
    { id: 'mid-term', title: t('docs.pages.roadmap.t2') },
    { id: 'long-term', title: t('docs.pages.roadmap.t3') },
    { id: 'contributing', title: t('docs.pages.roadmap.t4') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.roadmap.t5'), to: '/product/changelog' },
    { label: t('docs.pages.roadmap.t6'), to: '/product/integrations' },
  ]

  return (
    <DocPage
      title={t('docs.pages.roadmap.t7')}
      summary={t('docs.pages.roadmap.t8')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.roadmap.t9')}</p>

      <h2 id="near-term">{t('docs.pages.roadmap.t1')}</h2>
      <p>
        <strong>{t('docs.pages.roadmap.t10')}</strong>
      </p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.roadmap.t11" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.roadmap.t12" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.roadmap.t13" components={{ c0: <strong /> }} />
        </li>
      </ul>

      <h2 id="mid-term">{t('docs.pages.roadmap.t2')}</h2>
      <p>
        <strong>{t('docs.pages.roadmap.t14')}</strong>
      </p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.roadmap.t15" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.roadmap.t16" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.roadmap.t17" components={{ c0: <strong />, c1: <code /> }} />
        </li>
      </ul>

      <h2 id="long-term">{t('docs.pages.roadmap.t3')}</h2>
      <p>
        <strong>{t('docs.pages.roadmap.t18')}</strong>
      </p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.roadmap.t19" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.roadmap.t20" components={{ c0: <strong /> }} />
        </li>
      </ul>

      <h2 id="contributing">{t('docs.pages.roadmap.t4')}</h2>
      <p>{t('docs.pages.roadmap.t21')}</p>
      <ol>
        <li>{t('docs.pages.roadmap.t22')}</li>
        <li>{t('docs.pages.roadmap.t23')}</li>
        <li>{t('docs.pages.roadmap.t24')}</li>
      </ol>
    </DocPage>
  )
}
