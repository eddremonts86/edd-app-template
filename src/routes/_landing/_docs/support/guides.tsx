import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/support/guides')({
  component: GuidesPage,
})

function GuidesPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'setup', title: t('docs.pages.guides.t1') },
    { id: 'branding', title: t('docs.pages.guides.t2') },
    { id: 'modules', title: t('docs.pages.guides.t3') },
    { id: 'deploy', title: t('docs.pages.guides.t4') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.guides.t5'), to: '/support/documentation' },
    { label: t('docs.pages.guides.t6'), to: '/support/faq' },
  ]

  return (
    <DocPage
      title={t('docs.pages.guides.t7')}
      summary={t('docs.pages.guides.t8')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.guides.t9')}</p>

      <h2 id="setup">{t('docs.pages.guides.t10')}</h2>
      <p>{t('docs.pages.guides.t11')}</p>
      <ol>
        <li>
          <strong>{t('docs.pages.guides.t12')}</strong>
          <pre className="p-3 rounded-lg bg-muted text-xs font-mono">
            <code>git clone https://github.com/eddremonts86/edd-app-template.git my-app</code>
          </pre>
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.guides.t13"
            components={{
              c0: <strong />,
              c1: <a href="https://pnpm.io/" target="_blank" rel="noopener noreferrer" />,
              c2: <pre className="p-3 rounded-lg bg-muted text-xs font-mono" />,
              c3: <code />,
            }}
          />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.guides.t14"
            components={{
              c0: <strong />,
              c1: <pre className="p-3 rounded-lg bg-muted text-xs font-mono" />,
              c2: <code />,
            }}
          />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.guides.t15"
            components={{
              c0: <strong />,
              c1: <pre className="p-3 rounded-lg bg-muted text-xs font-mono" />,
              c2: <code />,
            }}
          />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.guides.t16"
            components={{
              c0: <strong />,
              c1: <pre className="p-3 rounded-lg bg-muted text-xs font-mono" />,
              c2: <code />,
              c3: <a href="http://localhost:3000" target="_blank" rel="noopener noreferrer" />,
            }}
          />
        </li>
      </ol>

      <h2 id="branding">{t('docs.pages.guides.t17')}</h2>
      <p>{t('docs.pages.guides.t18')}</p>
      <ul>
        <li>
          <Trans
            i18nKey="docs.pages.guides.t19"
            components={{
              c0: <strong />,
              c1: <code />,
              c2: <code />,
              c3: <code />,
              c4: <code />,
              c5: <code />,
              c6: <code />,
            }}
          />
        </li>
        <li>
          <Trans i18nKey="docs.pages.guides.t20" components={{ c0: <strong />, c1: <code /> }} />
        </li>
      </ul>

      <h2 id="modules">{t('docs.pages.guides.t21')}</h2>
      <p>{t('docs.pages.guides.t22')}</p>
      <ul>
        <li>{t('docs.pages.guides.t23')}</li>
        <li>
          <Trans
            i18nKey="docs.pages.guides.t24"
            components={{ c0: <a href="/starter/conventions" /> }}
          />
        </li>
      </ul>

      <h2 id="deploy">{t('docs.pages.guides.t25')}</h2>
      <p>{t('docs.pages.guides.t26')}</p>
      <ol>
        <li>{t('docs.pages.guides.t27')}</li>
        <li>
          <Trans
            i18nKey="docs.pages.guides.t28"
            components={{
              c0: <pre className="p-3 rounded-lg bg-muted text-xs font-mono" />,
              c1: <code />,
            }}
          />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.guides.t29"
            components={{
              c0: <pre className="p-3 rounded-lg bg-muted text-xs font-mono" />,
              c1: <code />,
            }}
          />
        </li>
      </ol>
    </DocPage>
  )
}
