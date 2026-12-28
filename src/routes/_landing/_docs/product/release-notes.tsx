import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/product/release-notes')({
  component: ReleaseNotesPage,
})

function ReleaseNotesPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'june-2026', title: t('docs.pages.releaseNotes.t1') },
    { id: 'upcoming', title: t('docs.pages.releaseNotes.t2') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.releaseNotes.t3'), to: '/product/changelog' },
    { label: t('docs.pages.releaseNotes.t4'), to: '/product/roadmap' },
  ]

  return (
    <DocPage
      title={t('docs.pages.releaseNotes.t5')}
      summary={t('docs.pages.releaseNotes.t6')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.releaseNotes.t7')}</p>

      <h2 id="june-2026">{t('docs.pages.releaseNotes.t8')}</h2>
      <p>{t('docs.pages.releaseNotes.t9')}</p>
      <h3>{t('docs.pages.releaseNotes.t10')}</h3>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.releaseNotes.t11" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.releaseNotes.t12" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.releaseNotes.t13" components={{ c0: <strong /> }} />
        </li>
      </ul>
      <h3>{t('docs.pages.releaseNotes.t14')}</h3>
      <p>
        <Trans
          i18nKey="docs.pages.releaseNotes.t15"
          components={{ c0: <a href="/support/guides" /> }}
        />
      </p>

      <h2 id="upcoming">{t('docs.pages.releaseNotes.t2')}</h2>
      <p>{t('docs.pages.releaseNotes.t16')}</p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.releaseNotes.t17" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.releaseNotes.t18" components={{ c0: <strong /> }} />
        </li>
      </ul>
    </DocPage>
  )
}
