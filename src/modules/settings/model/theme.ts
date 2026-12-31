/**
 * The theme model. A theme stores only what differs from `globals.css`, and it
 * stores it as numbers: the server writes the CSS itself, so nothing a person
 * typed can reach a `<style>` tag.
 */
import { z } from 'zod'

export const THEME_MODES = ['light', 'dark'] as const
export type ThemeMode = (typeof THEME_MODES)[number]

/** Every colour variable in `globals.css`. A test keeps the two in step. */
export const COLOR_TOKENS = [
  'background',
  'foreground',
  'card',
  'card-foreground',
  'popover',
  'popover-foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'destructive',
  'destructive-foreground',
  'success',
  'success-foreground',
  'warning',
  'warning-foreground',
  'info',
  'info-foreground',
  'border',
  'input',
  'ring',
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
  'sidebar',
  'sidebar-foreground',
  'sidebar-primary',
  'sidebar-primary-foreground',
  'sidebar-accent',
  'sidebar-accent-foreground',
  'sidebar-border',
  'sidebar-ring',
] as const
export type ColorToken = (typeof COLOR_TOKENS)[number]

/** The brand colour shows up under these names too; linked, they move as one. */
export const BRAND_TOKENS: ColorToken[] = ['primary', 'ring', 'sidebar-primary', 'sidebar-ring']

export const SHADOW_LEVELS = ['2xs', 'xs', 'sm', 'default', 'md', 'lg', 'xl', '2xl'] as const
export type ShadowLevel = (typeof SHADOW_LEVELS)[number]

const SANS_FALLBACK =
  "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji'"
const SERIF_FALLBACK = "ui-serif, Georgia, Cambria, 'Times New Roman', Times, serif"
const MONO_FALLBACK =
  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace"

/** The fonts a theme can name. Everything but `system*` ships with the app. */
export const FONTS = {
  sans: {
    geist: `'Geist Variable', ${SANS_FALLBACK}`,
    urbanist: `'Urbanist Variable', ${SANS_FALLBACK}`,
    system: SANS_FALLBACK,
  },
  serif: {
    geist: `'Geist Variable', ${SERIF_FALLBACK}`,
    urbanist: `'Urbanist Variable', ${SERIF_FALLBACK}`,
    system: SERIF_FALLBACK,
  },
  mono: {
    'geist-mono': `'Geist Mono Variable', ${MONO_FALLBACK}`,
    system: MONO_FALLBACK,
  },
} as const
export type FontKind = keyof typeof FONTS

const oklchSchema = z.object({
  l: z.number().min(0).max(1),
  c: z.number().min(0).max(0.5),
  h: z.number().min(0).max(360),
  alpha: z.number().min(0).max(1).optional(),
})
export type Oklch = z.infer<typeof oklchSchema>

const shadowSchema = z.object({
  x: z.number().min(-100).max(100),
  y: z.number().min(-100).max(100),
  blur: z.number().min(0).max(200),
  spread: z.number().min(-100).max(100),
  color: oklchSchema,
})
export type Shadow = z.infer<typeof shadowSchema>

/** Unknown keys are dropped, so a token removed later does not void a theme. */
function partial<Key extends string, Schema extends z.ZodType>(
  keys: readonly Key[],
  schema: Schema,
) {
  return z.object(
    Object.fromEntries(keys.map((key) => [key, schema.optional()])) as Record<
      Key,
      z.ZodOptional<Schema>
    >,
  )
}

const modeSchema = z.object({
  colors: partial(COLOR_TOKENS, oklchSchema).optional(),
  shadows: partial(SHADOW_LEVELS, shadowSchema).optional(),
})
export type ModeValues = z.infer<typeof modeSchema>

const fontName = <Kind extends FontKind>(kind: Kind) =>
  z.enum(Object.keys(FONTS[kind]) as [keyof (typeof FONTS)[Kind] & string]).optional()

/** A mode that is present is covered by the theme, even when it changes nothing. */
export const themeVersionSchema = z.object({
  light: modeSchema.optional(),
  dark: modeSchema.optional(),
  radius: z.number().min(0).max(2).optional(),
  fonts: z
    .object({ sans: fontName('sans'), serif: fontName('serif'), mono: fontName('mono') })
    .optional(),
})
export type ThemeVersion = z.infer<typeof themeVersionSchema>

/** What one mode needs in order to be drawn. */
export type ResolvedMode = ModeValues & Pick<ThemeVersion, 'radius' | 'fonts'>
export type ActiveTheme = Partial<Record<ThemeMode, ResolvedMode>>

export function resolveMode(version: ThemeVersion, mode: ThemeMode): ResolvedMode | undefined {
  const values = version[mode]
  return values && { ...values, radius: version.radius, fonts: version.fonts }
}

export function oklchToCss({ l, c, h, alpha }: Oklch): string {
  return alpha === undefined ? `oklch(${l} ${c} ${h})` : `oklch(${l} ${c} ${h} / ${alpha})`
}

export function shadowToCss({ x, y, blur, spread, color }: Shadow): string {
  return `${x}px ${y}px ${blur}px ${spread}px ${oklchToCss(color)}`
}

/** The CSS custom properties one mode overrides, in the order of the token lists. */
export function themeDeclarations({ colors, shadows, radius, fonts }: ResolvedMode) {
  const declarations: Array<[string, string]> = []

  for (const token of COLOR_TOKENS) {
    const color = colors?.[token]
    if (color) declarations.push([`--${token}`, oklchToCss(color)])
  }
  for (const level of SHADOW_LEVELS) {
    const shadow = shadows?.[level]
    const name = level === 'default' ? '--shadow' : `--shadow-${level}`
    if (shadow) declarations.push([name, shadowToCss(shadow)])
  }
  if (radius !== undefined) declarations.push(['--radius', `${radius}rem`])
  for (const kind of Object.keys(FONTS) as FontKind[]) {
    const font = fonts?.[kind]
    const stack = font && (FONTS[kind] as Record<string, string>)[font]
    if (stack) declarations.push([`--font-${kind}`, stack])
  }

  return declarations
}

// Two classes of specificity each, so they beat `:root` and `.dark` in the
// stylesheet whatever the order, and never leak from one mode into the other.
const MODE_SELECTOR: Record<ThemeMode, string> = {
  // The second selector of each is for a part of the page that shows that mode.
  light: ":root:not(.dark),:root [data-theme-scope='light']",
  dark: ":root.dark,:root [data-theme-scope='dark']",
}

export function buildThemeCss(theme: ActiveTheme): string {
  return THEME_MODES.map((mode) => {
    const values = theme[mode]
    const declarations = values ? themeDeclarations(values) : []
    if (declarations.length === 0) return ''
    const body = declarations.map(([name, value]) => `${name}:${value}`).join(';')
    return `${MODE_SELECTOR[mode]}{${body}}`
  }).join('')
}
