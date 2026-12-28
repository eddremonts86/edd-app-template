import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { effectiveColors } from '../../model/contrast'
import { DEFAULT_RADIUS } from '../../model/defaults'
import { buildThemeCss, type ThemeMode, type ThemeVersion } from '../../model/theme'

/**
 * A frame of its own per mode: theme variables are resolved at the document
 * root, so a box inside this page could not show different ones.
 */
export function ThemePreview({ mode, draft }: Readonly<{ mode: ThemeMode; draft: ThemeVersion }>) {
  const { t } = useTranslation()
  const frame = useRef<HTMLIFrameElement>(null)
  const [loads, setLoads] = useState(0)

  // Every value, not only the changed ones, so the live theme cannot show through.
  const values = draft[mode] ?? {}
  const css = buildThemeCss({
    [mode]: {
      ...values,
      colors: effectiveColors(mode, values),
      radius: draft.radius ?? DEFAULT_RADIUS,
      fonts: { sans: 'geist', serif: 'geist', mono: 'geist-mono', ...draft.fonts },
    },
  })

  useEffect(() => {
    const doc = frame.current?.contentDocument
    if (!doc?.head) return
    let style = doc.getElementById('theme-preview')
    if (!style) {
      style = doc.createElement('style')
      style.id = 'theme-preview'
      doc.head.append(style)
    }
    style.textContent = css
  }, [css, loads])

  return (
    <iframe
      ref={frame}
      title={t('settings.themes.previewOf', { mode: t(`settings.themes.mode.${mode}`) })}
      src={`/theme-preview?mode=${mode}`}
      onLoad={() => setLoads((count) => count + 1)}
      className="h-[34rem] w-full rounded-lg border"
    />
  )
}
