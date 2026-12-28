import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { parseThemeCss, toThemeCss } from '../../model/css'
import { completeMode } from '../../model/defaults'
import { mergeCss } from '../../model/merge'
import type { ThemeMode, ThemeVersion } from '../../model/theme'

export function CssExchange({
  draft,
  modes,
  onImport,
}: Readonly<{
  draft: ThemeVersion
  modes: ThemeMode[]
  onImport: (next: ThemeVersion) => void
}>) {
  const { t } = useTranslation()
  const importId = useId()
  const exportId = useId()
  const [pasted, setPasted] = useState('')
  const [report, setReport] = useState('')

  const exported = toThemeCss(
    Object.fromEntries(
      modes.map((mode) => [mode, completeMode(mode, draft[mode] ?? {}, draft.radius, draft.fonts)]),
    ),
  )

  const load = () => {
    const parsed = parseThemeCss(pasted)
    const { draft: next, count } = mergeCss(draft, parsed)
    onImport(next)
    setReport(
      [
        t('settings.themes.imported', { count }),
        parsed.skipped.length && t('settings.themes.skipped', { names: parsed.skipped.join(', ') }),
      ]
        .filter(Boolean)
        .join(' '),
    )
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor={importId}>{t('settings.themes.importLabel')}</Label>
        <Textarea
          id={importId}
          className="h-32 font-mono text-xs"
          placeholder={':root { --primary: oklch(0.5 0.1 200); }\n.dark { … }'}
          value={pasted}
          onChange={(event) => setPasted(event.target.value)}
        />
        <Button variant="outline" size="sm" disabled={!pasted.trim()} onClick={load}>
          {t('settings.themes.import')}
        </Button>
        <p className="text-sm text-muted-foreground" role="status">
          {report}
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor={exportId}>{t('settings.themes.exportLabel')}</Label>
        <Textarea id={exportId} className="h-32 font-mono text-xs" readOnly value={exported} />
        <Button
          variant="outline"
          size="sm"
          onClick={() => void navigator.clipboard.writeText(exported)}
        >
          {t('settings.themes.copyCss')}
        </Button>
      </div>
    </div>
  )
}
