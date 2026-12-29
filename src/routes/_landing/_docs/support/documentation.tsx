import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/support/documentation')({
  component: SupportDocumentationPage,
})

function SupportDocumentationPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'path', title: t('docs.pages.documentation.t1') },
    { id: 'model', title: t('docs.pages.documentation.t2') },
    { id: 'contact', title: t('docs.pages.documentation.t3') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.documentation.t4'), to: '/support/guides' },
    { label: t('docs.pages.documentation.t5'), to: '/support/faq' },
  ]

  return (
    <DocPage
      title={t('docs.pages.documentation.t6')}
      summary={t('docs.pages.documentation.t7')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.documentation.t8')}</p>

      <h2 id="path">{t('docs.pages.documentation.t1')}</h2>
      <p>{t('docs.pages.documentation.t9')}</p>
      <ol>
        <li>
          <Trans
            i18nKey="docs.pages.documentation.t10"
            components={{
              c0: <strong />,
              c1: <a href="/starter/architecture" />,
              c2: <a href="/starter/module-map" />,
            }}
          />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.documentation.t11"
            components={{ c0: <strong />, c1: <a href="/starter/design-tokens" /> }}
          />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.documentation.t12"
            components={{ c0: <strong />, c1: <a href="/support/guides" /> }}
          />
        </li>
      </ol>

      <h2 id="model">{t('docs.pages.documentation.t2')}</h2>
      <p>{t('docs.pages.documentation.t13')}</p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.documentation.t14" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.documentation.t15" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.documentation.t16" components={{ c0: <strong /> }} />
        </li>
      </ul>

      <h2 id="contact">{t('docs.pages.documentation.t3')}</h2>
      <p>{t('docs.pages.documentation.t17')}</p>
      <pre className="p-4 rounded-xl bg-muted/80 border border-border/40 overflow-x-auto text-xs md:text-sm font-mono mt-4">
        <code>{import.meta.env.VITE_SUPPORT_EMAIL || 'support@example.com'}</code>
      </pre>
      <p>{t('docs.pages.documentation.t18')}</p>
    </DocPage>
  )
}
