import { createFileRoute } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/legal/terms')({
  component: TermsPage,
})

function TermsPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'usage-terms', title: t('docs.pages.terms.t1') },
    { id: 'liability', title: t('docs.pages.terms.t2') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.terms.t3'), to: '/legal/privacy' },
    { label: t('docs.pages.terms.t4'), to: '/legal/licenses' },
  ]

  return (
    <DocPage
      title={t('docs.pages.terms.t5')}
      summary={t('docs.pages.terms.t6')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.terms.t7')}</p>

      <h2 id="usage-terms">{t('docs.pages.terms.t1')}</h2>
      <p>{t('docs.pages.terms.t8')}</p>

      <h2 id="liability">{t('docs.pages.terms.t2')}</h2>
      <p>{t('docs.pages.terms.t9')}</p>
      <p>{t('docs.pages.terms.t10')}</p>
    </DocPage>
  )
}
