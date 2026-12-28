import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/starter/design-tokens')({
  component: DesignTokensPage,
})

function DesignTokensPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'oklch-colors', title: t('docs.pages.designTokens.t1') },
    { id: 'fonts', title: t('docs.pages.designTokens.t2') },
    { id: 'radii-shadows', title: t('docs.pages.designTokens.t3') },
    { id: 'theme-customization', title: t('docs.pages.designTokens.t4') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.designTokens.t5'), to: '/starter/module-map' },
    { label: t('docs.pages.designTokens.t6'), to: '/starter/conventions' },
  ]

  return (
    <DocPage
      title={t('docs.pages.designTokens.t7')}
      summary={t('docs.pages.designTokens.t8')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>
        <Trans i18nKey="docs.pages.designTokens.t9" components={{ c0: <code /> }} />
      </p>

      <h2 id="oklch-colors">{t('docs.pages.designTokens.t1')}</h2>
      <p>
        <Trans i18nKey="docs.pages.designTokens.t10" components={{ c0: <strong /> }} />
      </p>

      <table className="min-w-full divide-y divide-border/40">
        <thead>
          <tr>
            <th className="text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground py-2">
              {t('docs.pages.designTokens.t11')}
            </th>
            <th className="text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground py-2">
              {t('docs.pages.designTokens.t12')}
            </th>
            <th className="text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground py-2">
              {t('docs.pages.designTokens.t13')}
            </th>
            <th className="text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground py-2">
              {t('docs.pages.designTokens.t14')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/30">
          <tr>
            <td className="py-2 font-mono text-xs">--background</td>
            <td className="py-2 font-mono text-xs">oklch(1 0 0)</td>
            <td className="py-2 font-mono text-xs">oklch(0.14 0 0)</td>
            <td className="py-2">{t('docs.pages.designTokens.t15')}</td>
          </tr>
          <tr>
            <td className="py-2 font-mono text-xs">--foreground</td>
            <td className="py-2 font-mono text-xs">oklch(0.14 0 0)</td>
            <td className="py-2 font-mono text-xs">oklch(0.99 0 0)</td>
            <td className="py-2">{t('docs.pages.designTokens.t16')}</td>
          </tr>
          <tr>
            <td className="py-2 font-mono text-xs">--primary</td>
            <td className="py-2 font-mono text-xs">oklch(0.2 0 0)</td>
            <td className="py-2 font-mono text-xs">oklch(0.92 0 0)</td>
            <td className="py-2">{t('docs.pages.designTokens.t17')}</td>
          </tr>
          <tr>
            <td className="py-2 font-mono text-xs">--card</td>
            <td className="py-2 font-mono text-xs">oklch(1 0 0)</td>
            <td className="py-2 font-mono text-xs">oklch(0.2 0 0)</td>
            <td className="py-2">{t('docs.pages.designTokens.t18')}</td>
          </tr>
          <tr>
            <td className="py-2 font-mono text-xs">--border</td>
            <td className="py-2 font-mono text-xs">oklch(0.92 0 0)</td>
            <td className="py-2 font-mono text-xs">oklch(1 0 0 / 10%)</td>
            <td className="py-2">{t('docs.pages.designTokens.t19')}</td>
          </tr>
        </tbody>
      </table>

      <h2 id="fonts">{t('docs.pages.designTokens.t2')}</h2>
      <p>{t('docs.pages.designTokens.t20')}</p>
      <ul>
        <li>
          <Trans
            i18nKey="docs.pages.designTokens.t21"
            components={{ c0: <strong />, c1: <code /> }}
          />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.designTokens.t22"
            components={{ c0: <strong />, c1: <code /> }}
          />
        </li>
      </ul>

      <h2 id="radii-shadows">{t('docs.pages.designTokens.t3')}</h2>
      <p>{t('docs.pages.designTokens.t23')}</p>
      <ul>
        <li>
          <Trans
            i18nKey="docs.pages.designTokens.t24"
            components={{ c0: <strong />, c1: <code />, c2: <code />, c3: <code />, c4: <code /> }}
          />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.designTokens.t25"
            components={{ c0: <strong />, c1: <code />, c2: <code /> }}
          />
        </li>
      </ul>

      <h2 id="theme-customization">{t('docs.pages.designTokens.t4')}</h2>
      <p>
        <Trans i18nKey="docs.pages.designTokens.t26" components={{ c0: <code /> }} />
      </p>
      <ol>
        <li>
          <Trans i18nKey="docs.pages.designTokens.t27" components={{ c0: <code /> }} />
        </li>
        <li>
          <Trans
            i18nKey="docs.pages.designTokens.t28"
            components={{ c0: <code />, c1: <code /> }}
          />
        </li>
      </ol>
    </DocPage>
  )
}
