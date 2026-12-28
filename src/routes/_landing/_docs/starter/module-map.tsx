import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/starter/module-map')({
  component: ModuleMapPage,
})

function ModuleMapPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'registry', title: t('docs.pages.moduleMap.t1') },
    { id: 'module-catalog', title: t('docs.pages.moduleMap.t2') },
    { id: 'manifest', title: t('docs.pages.moduleMap.t3') },
    { id: 'resolution', title: t('docs.pages.moduleMap.t4') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.moduleMap.t5'), to: '/starter/architecture' },
    { label: t('docs.pages.moduleMap.t6'), to: '/starter/conventions' },
  ]

  return (
    <DocPage
      title={t('docs.pages.moduleMap.t7')}
      summary={t('docs.pages.moduleMap.t8')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>
        <Trans i18nKey="docs.pages.moduleMap.t9" components={{ c0: <code /> }} />
      </p>

      <h2 id="registry">{t('docs.pages.moduleMap.t1')}</h2>
      <p>
        <Trans i18nKey="docs.pages.moduleMap.t10" components={{ c0: <code />, c1: <code /> }} />
      </p>

      <h2 id="module-catalog">{t('docs.pages.moduleMap.t2')}</h2>
      <p>{t('docs.pages.moduleMap.t11')}</p>
      <table className="min-w-full divide-y divide-border/40">
        <thead>
          <tr>
            <th className="text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground py-2">
              {t('docs.pages.moduleMap.t12')}
            </th>
            <th className="text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground py-2">
              {t('docs.pages.moduleMap.t13')}
            </th>
            <th className="text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground py-2">
              {t('docs.pages.moduleMap.t14')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/30">
          <tr>
            <td className="py-2 font-mono text-xs">landing</td>
            <td className="py-2">{t('docs.pages.moduleMap.t15')}</td>
            <td className="py-2">{t('docs.pages.moduleMap.t16')}</td>
          </tr>
          <tr>
            <td className="py-2 font-mono text-xs">auth</td>
            <td className="py-2">{t('docs.pages.moduleMap.t17')}</td>
            <td className="py-2">{t('docs.pages.moduleMap.t18')}</td>
          </tr>
          <tr>
            <td className="py-2 font-mono text-xs">dashboard</td>
            <td className="py-2">{t('docs.pages.moduleMap.t19')}</td>
            <td className="py-2">{t('docs.pages.moduleMap.t20')}</td>
          </tr>
          <tr>
            <td className="py-2 font-mono text-xs">ai</td>
            <td className="py-2">{t('docs.pages.moduleMap.t21')}</td>
            <td className="py-2">{t('docs.pages.moduleMap.t22')}</td>
          </tr>
          <tr>
            <td className="py-2 font-mono text-xs">users</td>
            <td className="py-2">{t('docs.pages.moduleMap.t23')}</td>
            <td className="py-2">{t('docs.pages.moduleMap.t24')}</td>
          </tr>
          <tr>
            <td className="py-2 font-mono text-xs">settings</td>
            <td className="py-2">{t('docs.pages.moduleMap.t25')}</td>
            <td className="py-2">{t('docs.pages.moduleMap.t26')}</td>
          </tr>
          <tr>
            <td className="py-2 font-mono text-xs">help</td>
            <td className="py-2">{t('docs.pages.moduleMap.t27')}</td>
            <td className="py-2">{t('docs.pages.moduleMap.t28')}</td>
          </tr>
        </tbody>
      </table>

      <h2 id="manifest">{t('docs.pages.moduleMap.t3')}</h2>
      <p>
        <Trans i18nKey="docs.pages.moduleMap.t29" components={{ c0: <code /> }} />
      </p>
      <pre className="p-4 rounded-xl bg-muted/80 border border-border/40 overflow-x-auto text-xs md:text-sm font-mono">
        <code>{`import { IconSearch } from '@tabler/icons-react'
import type { AppModuleManifest } from '@/modules/core/types'

export const aiModule: AppModuleManifest = {
  id: 'ai',
  title: 'AI Workspace',
  description: 'Local and cloud provider AI models.',
  routes: [
    { path: '/api/ai/chat', kind: 'api' },
    { path: '/api/ai/search', kind: 'api' }
  ],
  navigation: [
    {
      id: 'core',
      title: 'Core',
      kind: 'main',
      order: 10,
      items: [
        {
          id: 'ai-search',
          titleKey: 'sidebar.secondary.search',
          fallbackTitle: 'Search',
          icon: IconSearch,
          order: 10
        }
      ]
    }
  ]
}`}</code>
      </pre>

      <h2 id="resolution">{t('docs.pages.moduleMap.t4')}</h2>
      <p>{t('docs.pages.moduleMap.t30')}</p>

      {/* Mermaid diagram */}
      <pre className="mermaid p-4 rounded-xl bg-muted/40 border border-border/30 overflow-x-auto text-xs">
        {`graph TD
  EnvVars[VITE_ENABLED_MODULES] --> CoreReg[core/registry.ts]
  CoreReg --> LoadManifests[Load Module Manifests]
  LoadManifests --> ResolveDeps[Resolve Dependencies]
  ResolveDeps --> FilterDisabled[Filter Out Disabled Modules]
  FilterDisabled --> GenerateRoutes[Compile Route Map]
  FilterDisabled --> GenerateSidebar[Construct Sidebar Navigation]`}
      </pre>
    </DocPage>
  )
}
