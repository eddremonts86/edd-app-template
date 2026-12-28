/** Reads and writes themes as the `:root` / `.dark` CSS that shadcn themes use. */
import { hexToOklch } from './color'
import {
  COLOR_TOKENS,
  type ModeValues,
  type Oklch,
  type Shadow,
  SHADOW_LEVELS,
  themeDeclarations,
  themeVersionSchema,
  type ResolvedMode,
  type ThemeMode,
} from './theme'

const SELECTORS: Record<ThemeMode, string> = { light: ':root', dark: '.dark' }

function number(text: string, percentOf = 100): number {
  return text.endsWith('%') ? (parseFloat(text) / 100) * (percentOf / 100) : Number(text)
}

export function parseColor(value: string): Oklch | null {
  if (value.startsWith('#')) {
    const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(value)
    return hexToOklch(
      short
        ? short
            .slice(1)
            .map((x) => x + x)
            .join('')
        : value,
    )
  }
  const match = /^oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i.exec(
    value,
  )
  if (!match) return null
  const [, l, c, h, alpha] = match
  return {
    l: number(l!),
    c: Number(c),
    h: Number(h),
    ...(alpha && { alpha: number(alpha) }),
  }
}

/** One layer: `x y [blur [spread]] colour`. */
export function parseShadow(value: string): Shadow | null {
  const match = /^((?:-?[\d.]+(?:px)?\s+){2,4})(oklch\([^)]*\)|#[0-9a-f]{3,6})$/i.exec(value)
  if (!match) return null
  const [x = 0, y = 0, blur = 0, spread = 0] = match[1]!.trim().split(/\s+/).map(parseFloat)
  const color = parseColor(match[2]!)
  return color && { x, y, blur, spread, color }
}

export interface ParsedCss {
  light?: ModeValues
  dark?: ModeValues
  radius?: number
  /** Variables found but not understood. */
  skipped: string[]
}

export function parseThemeCss(css: string): ParsedCss {
  const result: ParsedCss = { skipped: [] }
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '')

  for (const [mode, selector] of Object.entries(SELECTORS) as Array<[ThemeMode, string]>) {
    const escaped = selector.replace('.', '\\.')
    const blocks = [
      ...bare.matchAll(new RegExp(`(?:^|[\\s}{])${escaped}(?:\\s*,[^{}]*)?\\s*\\{([^}]*)\\}`, 'g')),
    ]
    if (blocks.length === 0) continue

    const colors: Record<string, Oklch> = {}
    const shadows: Record<string, Shadow> = {}
    const declarations = blocks
      .flatMap((block) => block[1]!.split(';'))
      .map((line) => /^\s*--([a-z0-9-]+)\s*:\s*([\s\S]+?)\s*$/i.exec(line))

    for (const declaration of declarations) {
      if (!declaration) continue
      const [, name, value] = declaration as unknown as [string, string, string]
      const level = name === 'shadow' ? 'default' : /^shadow-(.+)$/.exec(name)?.[1]

      if (name === 'radius') {
        const radius = /^([\d.]+)(rem|px)?$/.exec(value)
        const rem = radius && Number(radius[1]) / (radius[2] === 'px' ? 16 : 1)
        if (rem !== null && themeVersionSchema.shape.radius.safeParse(rem).success) {
          result.radius = rem
          continue
        }
      } else if ((COLOR_TOKENS as readonly string[]).includes(name)) {
        const color = parseColor(value)
        if (
          color &&
          themeVersionSchema.safeParse({ [mode]: { colors: { [name]: color } } }).success
        ) {
          colors[name] = color
          continue
        }
      } else if (level && (SHADOW_LEVELS as readonly string[]).includes(level)) {
        const shadow = parseShadow(value)
        const fits = { [mode]: { shadows: { [level]: shadow } } }
        if (shadow && themeVersionSchema.safeParse(fits).success) {
          shadows[level] = shadow
          continue
        }
      }
      result.skipped.push(`--${name}`)
    }

    result[mode] = { colors, shadows }
  }

  result.skipped = [...new Set(result.skipped)]
  return result
}

/** The stylesheet form of complete values, ready to paste into `globals.css`. */
export function toThemeCss(modes: Partial<Record<ThemeMode, ResolvedMode>>): string {
  return (Object.entries(SELECTORS) as Array<[ThemeMode, string]>)
    .flatMap(([mode, selector]) => {
      const values = modes[mode]
      if (!values) return []
      const lines = themeDeclarations(values).map(([name, value]) => `  ${name}: ${value};`)
      return [`${selector} {\n${lines.join('\n')}\n}\n`]
    })
    .join('\n')
}
