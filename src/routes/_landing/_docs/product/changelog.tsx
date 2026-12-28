import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/product/changelog')({
  component: ChangelogPage,
})

function ChangelogPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'v011', title: t('docs.pages.changelog.t1') },
    { id: 'v010', title: t('docs.pages.changelog.t2') },
    { id: 'standards', title: t('docs.pages.changelog.t3') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.changelog.t4'), to: '/product/release-notes' },
    { label: t('docs.pages.changelog.t5'), to: '/product/roadmap' },
  ]

  return (
    <DocPage
      title={t('docs.pages.changelog.t6')}
      summary={t('docs.pages.changelog.t7')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.changelog.t8')}</p>

      <h2 id="v011">{t('docs.pages.changelog.t9')}</h2>
      <p>{t('docs.pages.changelog.t10')}</p>
      <h3>{t('docs.pages.changelog.t11')}</h3>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.changelog.t12" components={{ c0: <strong />, c1: <code /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.changelog.t13" components={{ c0: <strong />, c1: <code /> }} />
        </li>
      </ul>
      <h3>{t('docs.pages.changelog.t14')}</h3>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.changelog.t15" components={{ c0: <strong />, c1: <code /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.changelog.t16" components={{ c0: <strong /> }} />
        </li>
      </ul>

      <h2 id="v010">{t('docs.pages.changelog.t17')}</h2>
      <p>{t('docs.pages.changelog.t18')}</p>
      <h3>{t('docs.pages.changelog.t11')}</h3>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.changelog.t19" components={{ c0: <strong />, c1: <code /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.changelog.t20" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.changelog.t21" components={{ c0: <strong /> }} />
        </li>
      </ul>

      <h2 id="standards">{t('docs.pages.changelog.t3')}</h2>
      <p>{t('docs.pages.changelog.t22')}</p>
      <ol>
        <li>
          <Trans
            i18nKey="docs.pages.changelog.t23"
            components={{ c0: <code />, c1: <code />, c2: <code /> }}
          />
        </li>
        <li>{t('docs.pages.changelog.t24')}</li>
        <li>{t('docs.pages.changelog.t25')}</li>
      </ol>
    </DocPage>
  )
}
