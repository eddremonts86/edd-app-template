/**
 * The Default theme is `globals.css` itself, read from the file so that an app
 * which restyles the stylesheet gets the right starting values without a copy.
 */
import css from '@/shared/styles/globals.css?raw'
import { parseThemeCss } from './css'
import type { ColorToken, ModeValues, Oklch, Shadow, ShadowLevel, ThemeMode } from './theme'

const parsed = parseThemeCss(css)

export const DEFAULT_COLORS = {
  light: parsed.light?.colors ?? {},
  dark: parsed.dark?.colors ?? {},
} as Record<ThemeMode, Record<ColorToken, Oklch>>

export const DEFAULT_SHADOWS = {
  light: parsed.light?.shadows ?? {},
  dark: parsed.dark?.shadows ?? {},
} as Record<ThemeMode, Record<ShadowLevel, Shadow>>

export const DEFAULT_RADIUS = parsed.radius ?? 0

export const DEFAULT_FONTS = { sans: 'geist', serif: 'geist', mono: 'geist-mono' } as const

/** One mode as it is drawn: what the theme sets, over Default for the rest. */
export const completeMode = (
  mode: ThemeMode,
  values: ModeValues,
  radius?: number,
  fonts?: Partial<Record<'sans' | 'serif' | 'mono', string>>,
) => ({
  colors: { ...DEFAULT_COLORS[mode], ...(values.colors as Record<ColorToken, Oklch>) },
  shadows: { ...DEFAULT_SHADOWS[mode], ...(values.shadows as Record<ShadowLevel, Shadow>) },
  radius: radius ?? DEFAULT_RADIUS,
  fonts: { ...DEFAULT_FONTS, ...(fonts as object) },
})
