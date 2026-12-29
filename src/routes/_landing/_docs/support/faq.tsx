import { createFileRoute } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/support/faq')({
  component: FAQPage,
})

function FAQPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'purpose', title: t('docs.pages.faq.t1') },
    { id: 'modules-selection', title: t('docs.pages.faq.t2') },
    { id: 'setup-duration', title: t('docs.pages.faq.t3') },
    { id: 'support-inclusion', title: t('docs.pages.faq.t4') },
    { id: 'open-source-license', title: t('docs.pages.faq.t5') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.faq.t6'), to: '/starter/architecture' },
    { label: t('docs.pages.faq.t7'), to: '/support/guides' },
  ]

  return (
    <DocPage
      title={t('docs.pages.faq.t8')}
      summary={t('docs.pages.faq.t9')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.faq.t10')}</p>

      <h2 id="purpose">{t('docs.pages.faq.t1')}</h2>
      <p>{t('docs.pages.faq.t11')}</p>

      <h2 id="modules-selection">{t('docs.pages.faq.t2')}</h2>
      <p>{t('docs.pages.faq.t12')}</p>

      <h2 id="setup-duration">{t('docs.pages.faq.t3')}</h2>
      <p>{t('docs.pages.faq.t13')}</p>

      <h2 id="support-inclusion">{t('docs.pages.faq.t4')}</h2>
      <p>{t('docs.pages.faq.t14')}</p>

      <h2 id="open-source-license">{t('docs.pages.faq.t5')}</h2>
      <p>{t('docs.pages.faq.t15')}</p>
    </DocPage>
  )
}
