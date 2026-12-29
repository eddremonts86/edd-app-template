import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/starter/architecture')({
  component: ArchitecturePage,
})

function ArchitecturePage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'layers', title: t('docs.pages.architecture.t1') },
    { id: 'routing', title: t('docs.pages.architecture.t2') },
    { id: 'module-boundaries', title: t('docs.pages.architecture.t3') },
    { id: 'data-flows', title: t('docs.pages.architecture.t4') },
    { id: 'visual-map', title: t('docs.pages.architecture.t5') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.architecture.t6'), to: '/starter/module-map' },
    { label: t('docs.pages.architecture.t7'), to: '/starter/conventions' },
  ]

  return (
    <DocPage
      title={t('docs.pages.architecture.t8')}
      summary={t('docs.pages.architecture.t9')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.architecture.t10')}</p>

      <h2 id="layers">{t('docs.pages.architecture.t1')}</h2>
      <p>{t('docs.pages.architecture.t11')}</p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.architecture.t12" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.architecture.t13"
            components={{ c0: <strong />, c1: <code />, c2: <code />, c3: <code /> }}
          />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.architecture.t14"
            components={{ c0: <strong />, c1: <code /> }}
          />
        </li>
      </ul>

      <h2 id="routing">{t('docs.pages.architecture.t2')}</h2>
      <p>
        <Trans i18nKey="docs.pages.architecture.t15" components={{ c0: <strong /> }} />
      </p>
      <ul>
        <li>
          <Trans
            i18nKey="docs.pages.architecture.t16"
            components={{ c0: <strong />, c1: <code />, c2: <code /> }}
          />
        </li>
        <li>
          <Trans i18nKey="docs.pages.architecture.t17" components={{ c0: <strong /> }} />
        </li>
      </ul>

      <h2 id="module-boundaries">{t('docs.pages.architecture.t3')}</h2>
      <p>{t('docs.pages.architecture.t18')}</p>

      <div className="p-4 rounded-xl border border-warning/45 bg-warning/5 my-4">
        <p className="font-bold text-warning-foreground text-sm m-0">
          {t('docs.pages.architecture.t19')}
        </p>
        <p className="text-xs text-muted-foreground mt-1 m-0">
          <Trans
            i18nKey="docs.pages.architecture.t20"
            components={{ c0: <code />, c1: <code />, c2: <code />, c3: <code /> }}
          />
        </p>
      </div>

      <h2 id="data-flows">{t('docs.pages.architecture.t4')}</h2>
      <p>{t('docs.pages.architecture.t21')}</p>
      <ol>
        <li>
          <Trans i18nKey="docs.pages.architecture.t22" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.architecture.t23"
            components={{ c0: <strong />, c1: <strong /> }}
          />
        </li>
        <li>
          <Trans i18nKey="docs.pages.architecture.t24" components={{ c0: <strong /> }} />
        </li>
      </ol>

      <h2 id="visual-map">{t('docs.pages.architecture.t5')}</h2>
      <p>{t('docs.pages.architecture.t25')}</p>

      <div className="not-prose my-6 rounded-2xl overflow-hidden border border-border/40 shadow-md">
        <img
          src="/flat_modular_architecture.png"
          alt={t('docs.pages.architecture.t26')}
          className="w-full object-cover"
        />
        <div className="bg-muted/40 px-4 py-2 border-t border-border/30 text-center">
          <span className="text-xs text-muted-foreground font-medium">
            {t('docs.pages.architecture.t27')}
          </span>
        </div>
      </div>
    </DocPage>
  )
}
