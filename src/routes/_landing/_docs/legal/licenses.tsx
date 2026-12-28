import { createFileRoute } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { DocPage } from '../-_DocPage'

export const Route = createFileRoute('/_landing/_docs/legal/licenses')({
  component: LicensesPage,
})

function LicensesPage() {
  const { t } = useTranslation()

  const sections = [
    { id: 'project-license', title: t('docs.pages.licenses.t1') },
    { id: 'dependencies', title: t('docs.pages.licenses.t2') },
  ]

  const relatedLinks = [
    { label: t('docs.pages.licenses.t3'), to: '/legal/terms' },
    { label: t('docs.pages.licenses.t4'), to: '/legal/privacy' },
  ]

  return (
    <DocPage
      title={t('docs.pages.licenses.t5')}
      summary={t('docs.pages.licenses.t6')}
      sections={sections}
      relatedLinks={relatedLinks}
    >
      <p>{t('docs.pages.licenses.t7')}</p>

      <h2 id="project-license">{t('docs.pages.licenses.t1')}</h2>
      <p>{t('docs.pages.licenses.t8')}</p>
      <pre className="p-4 rounded-xl bg-muted/80 border border-border/40 overflow-x-auto text-xs md:text-sm font-mono mt-4 leading-relaxed">
        {`Copyright (c) 2026 eddremonts

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`}
      </pre>

      <h2 id="dependencies">{t('docs.pages.licenses.t2')}</h2>
      <p>{t('docs.pages.licenses.t9')}</p>
      <ul>
        <li>
          <Trans i18nKey="docs.pages.licenses.t10" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.licenses.t11" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.licenses.t12" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.licenses.t13" components={{ c0: <strong /> }} />
        </li>
        <li>
          <Trans i18nKey="docs.pages.licenses.t14" components={{ c0: <strong /> }} />
        </li>
      </ul>
      <p>{t('docs.pages.licenses.t15')}</p>
    </DocPage>
  )
}
