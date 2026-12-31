// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vite-plus/test'

/** A colour a theme cannot change: a Tailwind palette class or a literal value. */
const FIXED =
  /(?<![\w/])(?:bg|text|border|ring|from|to|via|fill|stroke|outline|decoration|divide|placeholder|accent|caret|shadow)-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})(?![\w-])|#(?:[0-9a-f]{6}|[0-9a-f]{3})(?![\w-])|(?<![a-z])(?:rgba?|hsla?|oklch)\(/i

/** Where a fixed colour is right, and why. */
const ALLOWED: Record<string, RegExp | 'all'> = {
  // Scrims darken whatever is behind them, in every theme.
  'components/ui/alert-dialog.tsx': /bg-black\/50/,
  'components/ui/dialog.tsx': /bg-black\/50/,
  'components/ui/sheet.tsx': /bg-black\/50/,
  'components/ui/drawer.tsx': /bg-black\/10/,
  'modules/ai/components/ConversationPanel.tsx': /bg-black\/20/,
  // The thumb stays white on the track in both modes.
  'components/ui/slider.tsx': /bg-white/,
  // Selectors that match the defaults Recharts writes, to restyle them.
  'components/ui/chart.tsx': /#ccc|#fff/,
  // A picture of a desktop window's three buttons.
  'modules/landing/components/scenes/FirstMinuteScene.tsx': /bg-(red|amber|green)-400\/70/,
  // A canvas needs a colour string when a variable is missing.
  'modules/landing/hooks/useWaveAnimation.ts': /rgba\(/,
  // A provider's brand mark.
  'modules/settings/ui/AiIcons.tsx': /#000/,
  // Fallbacks for a message rendered without a theme.
  'modules/email/server/templates.ts': /#[0-9a-f]{6}/,
  // A colour per person, derived from their name.
  'shared/lib/avatar.ts': /hsl\(/,
  // Text shown to the reader, not styling.
  'routes/_landing/_docs/starter/design-tokens.tsx': /oklch\(/,
  'modules/settings/ui/themes/CssExchange.tsx': /oklch\(/,
  // Drawn on top of the color being edited, which the current theme knows nothing about.
  'modules/settings/ui/themes/ColorControl.tsx': /(text|border)-white|(text|outline)-black/,
  // The stylesheet that defines the theme.
  'shared/styles/globals.css': 'all',
}

const src = join(process.cwd(), 'src')

describe('colours come from the theme', () => {
  it('finds no fixed colour outside the allow list', () => {
    const found: string[] = []
    for (const entry of readdirSync(src, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || !/\.(tsx?|css)$/.test(entry.name)) continue
      const path = join(entry.parentPath, entry.name)
      const file = relative(src, path).replaceAll('\\', '/')
      if (file.startsWith('modules/settings/model/')) continue
      const allowed = ALLOWED[file]
      if (allowed === 'all') continue

      readFileSync(path, 'utf8')
        .split('\n')
        .forEach((line, index) => {
          let rest = line
          if (allowed) rest = rest.replace(new RegExp(allowed.source, 'gi'), '')
          const match = FIXED.exec(rest)
          if (match) found.push(`${file}:${index + 1} ${match[0]}`)
        })
    }
    expect(found).toEqual([])
  })
})
