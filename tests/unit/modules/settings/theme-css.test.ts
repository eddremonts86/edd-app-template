// @vitest-environment node
import { describe, expect, it } from 'vite-plus/test'
import { isReadable, contrastFailures } from '@/modules/settings/model/contrast'
import { parseShadow, parseThemeCss, toThemeCss } from '@/modules/settings/model/css'
import { completeMode, DEFAULT_SHADOWS } from '@/modules/settings/model/defaults'
import { mergeCss } from '@/modules/settings/model/merge'
import { PRESET_IDS, PRESETS } from '@/modules/settings/model/presets'
import { SHADOW_LEVELS, themeVersionSchema } from '@/modules/settings/model/theme'

describe('starter themes', () => {
  it.each(PRESET_IDS)('%s is valid and passes every blocking check', (id) => {
    const preset = PRESETS[id]
    expect(themeVersionSchema.parse(preset)).toEqual(preset)
    for (const mode of ['light', 'dark'] as const) {
      expect(contrastFailures(mode, preset[mode]!).filter((failure) => failure.blocks)).toEqual([])
    }
    expect(isReadable(preset)).toBe(true)
  })
})

describe('theme CSS', () => {
  it('reads every Default shadow from the stylesheet', () => {
    for (const mode of ['light', 'dark'] as const) {
      expect(Object.keys(DEFAULT_SHADOWS[mode])).toEqual([...SHADOW_LEVELS])
    }
    expect(DEFAULT_SHADOWS.light['2xl']).toMatchObject({ x: 0, y: 24, blur: 60, spread: -10 })
  })

  it('reads back what it writes', () => {
    const values = completeMode('dark', PRESETS.summer.dark!, 0.5)
    const parsed = parseThemeCss(toThemeCss({ dark: values }))
    expect(parsed.light).toBeUndefined()
    expect(parsed.radius).toBe(0.5)
    expect(parsed.dark).toEqual({ colors: values.colors, shadows: values.shadows })
    // Fonts are picked from the list, not taken from pasted text.
    expect(parsed.skipped).toEqual(['--font-sans', '--font-serif', '--font-mono'])
  })

  it('reads a pasted shadcn theme and says what it could not', () => {
    const parsed = parseThemeCss(`
      @layer base {
        :root {
          --radius: 10px; /* corners */
          --primary: #0af;
          --background: oklch(98% 0 0);
          --border: oklch(1 0 0 / 10%);
          --card: hsl(0 0% 100%);
          --ring: red;}</style>;
        }
      }
    `)
    expect(parsed.radius).toBe(0.625)
    expect(parsed.light!.colors).toMatchObject({
      background: { l: 0.98, c: 0, h: 0 },
      border: { alpha: 0.1 },
    })
    expect(Object.keys(parsed.light!.colors!)).toEqual(['primary', 'background', 'border'])
    expect(parsed.skipped).toEqual(['--card', '--ring'])
  })

  it('adds a partial paste to the draft instead of replacing it', () => {
    const kept = { l: 0.45, c: 0.1, h: 150 }
    const draft = { light: { colors: { primary: kept, card: kept } }, dark: {} }
    const { draft: next, count } = mergeCss(draft, parseThemeCss(':root { --card: #ffffff; }'))
    expect(count).toBe(1)
    // The pasted card is Default's, so the theme stops overriding it.
    expect(next.light!.colors).toEqual({ primary: kept })
  })

  it.each(['0 1px 2px 0 oklch(0 0 0 / 0.1), 0 0 1px #000', '0 1px red', 'inset 0 1px #000'])(
    'leaves %s alone',
    (value) => expect(parseShadow(value)).toBeNull(),
  )
})
