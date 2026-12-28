/**
 * The Default theme is `globals.css` itself, read from the file so that an app
 * which restyles the stylesheet gets the right starting values without a copy.
 */
import css from '@/shared/styles/globals.css?raw'
import { hexToOklch } from './color'
import { COLOR_TOKENS, type ColorToken, type Oklch, type ThemeMode } from './theme'

function parseColor(value: string): Oklch | null {
  if (value.startsWith('#')) return hexToOklch(value)
  const match = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+)(%?))?\s*\)$/.exec(
    value,
  )
  if (!match) return null
  const [, l, c, h, alpha, percent] = match
  return {
    l: Number(l),
    c: Number(c),
    h: Number(h),
    ...(alpha && { alpha: Number(alpha) / (percent ? 100 : 1) }),
  }
}

function block(selector: string): Map<string, string> {
  const body = css.split(`\n${selector} {`)[1]?.split('\n}')[0] ?? ''
  return new Map(
    [...body.matchAll(/^\s*--([a-z0-9-]+):\s*([^;]+);/gm)].map((match) => [
      match[1]!,
      match[2]!.trim(),
    ]),
  )
}

function colors(values: Map<string, string>): Record<ColorToken, Oklch> {
  return Object.fromEntries(
    COLOR_TOKENS.map((token) => [
      token,
      parseColor(values.get(token) ?? '') ?? { l: 0, c: 0, h: 0 },
    ]),
  ) as Record<ColorToken, Oklch>
}

const root = block(':root')

export const DEFAULT_COLORS: Record<ThemeMode, Record<ColorToken, Oklch>> = {
  light: colors(root),
  dark: colors(block('.dark')),
}

export const DEFAULT_RADIUS = parseFloat(root.get('radius') ?? '') || 0
