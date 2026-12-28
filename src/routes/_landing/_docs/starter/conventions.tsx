import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/starter/conventions')({
  component: ConventionsPage,
})

function ConventionsPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'module-boundaries', title: t('docs.pages.conventions.t1') },
    { id: 'env-validation', title: t('docs.pages.conventions.t2') },
    { id: 'routing', title: t('docs.pages.conventions.t3') },
    { id: 'testing', title: t('docs.pages.conventions.t4') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.conventions.t5'), to: '/starter/architecture' },
    { label: t('docs.pages.conventions.t6'), to: '/starter/module-map' },
  ]

  return (
    <DocPage
      title={t('docs.pages.conventions.t7')}
      summary={t('docs.pages.conventions.t8')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.conventions.t9')}</p>

      <h2 id="module-boundaries">{t('docs.pages.conventions.t1')}</h2>
      <p>{t('docs.pages.conventions.t10')}</p>
      <ul>
        <li>
          <Trans
            i18nKey="docs.pages.conventions.t11"
            components={{ c0: <strong />, c1: <code /> }}
          />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.conventions.t12"
            components={{ c0: <strong />, c1: <code />, c2: <code /> }}
          />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.conventions.t13"
            components={{ c0: <strong />, c1: <code />, c2: <code /> }}
          />
        </li>
      </ul>

      {/* Mermaid boundary diagram */}
      <pre className="mermaid p-4 rounded-xl bg-muted/40 border border-border/30 overflow-x-auto text-xs">
        {`graph LR
  subgraph Modules Layer
    AI[modules/ai]
    Auth[modules/auth]
    SharedMod[modules/shared]
  end
  subgraph Shared Core
    Tech[src/shared]
  end
  AI --> SharedMod
  Auth --> SharedMod
  AI -.-> |FORBIDDEN DIRECT IMPORT| Auth
  AI --> Tech
  Auth --> Tech`}
      </pre>

      <h2 id="env-validation">{t('docs.pages.conventions.t2')}</h2>
      <p>
        <Trans i18nKey="docs.pages.conventions.t14" components={{ c0: <code />, c1: <code /> }} />
      </p>
      <pre className="p-4 rounded-xl bg-muted/80 border border-border/40 overflow-x-auto text-xs md:text-sm font-mono">
        <code>{`import { z } from 'zod'

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  VITE_ENABLED_MODULES: z.string().optional(),
  AI_PROVIDER: z.enum(['openai', 'anthropic', 'ollama']).default('ollama')
})

export const env = envSchema.parse(import.meta.env)`}</code>
      </pre>

      <h2 id="routing">{t('docs.pages.conventions.t3')}</h2>
      <p>{t('docs.pages.conventions.t15')}</p>
      <ol>
        <li>
          <Trans i18nKey="docs.pages.conventions.t16" components={{ c0: <code /> }} />
        </li>
        <li>{t('docs.pages.conventions.t17')}</li>
        <li>{t('docs.pages.conventions.t18')}</li>
      </ol>

      <h2 id="testing">{t('docs.pages.conventions.t4')}</h2>
      <p>{t('docs.pages.conventions.t19')}</p>
      <ul>
        <li>
          <Trans
            i18nKey="docs.pages.conventions.t20"
            components={{ c0: <strong />, c1: <strong />, c2: <code />, c3: <code /> }}
          />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.conventions.t21"
            components={{ c0: <strong />, c1: <strong />, c2: <code />, c3: <code /> }}
          />
        </li>
      </ul>
    </DocPage>
  )
}
