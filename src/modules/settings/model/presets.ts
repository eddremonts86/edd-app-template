/** Starter themes. They are added switched off, and are ordinary themes after that. */
import type { ColorToken, ModeValues, Oklch, ThemeVersion } from './theme'

export const PRESET_IDS = ['summer', 'valentine', 'christmas'] as const
export type PresetId = (typeof PRESET_IDS)[number]

type Colors = Partial<Record<ColorToken, Oklch>>
const color = (l: number, c: number, h: number): Oklch => ({ l, c, h })

const brand = (primary: Oklch, on: Oklch): Colors => ({
  primary,
  'primary-foreground': on,
  ring: primary,
  'sidebar-primary': primary,
  'sidebar-primary-foreground': on,
  'sidebar-ring': primary,
})

const accent = (surface: Oklch, text: Oklch): Colors => ({
  accent: surface,
  'accent-foreground': text,
  'sidebar-accent': surface,
  'sidebar-accent-foreground': text,
})

const charts = (...ramp: Oklch[]): Colors =>
  Object.fromEntries(ramp.map((value, index) => [`chart-${index + 1}`, value]))

/** The dark surfaces, all leaning towards one hue. */
const night = (hue: number): Colors => ({
  background: color(0.14, 0.018, hue),
  card: color(0.18, 0.02, hue),
  popover: color(0.18, 0.02, hue),
  secondary: color(0.23, 0.02, hue),
  muted: color(0.23, 0.02, hue),
  border: color(0.26, 0.02, hue),
  input: color(0.26, 0.02, hue),
  sidebar: color(0.19, 0.02, hue),
  'sidebar-border': color(0.27, 0.02, hue),
  'muted-foreground': color(0.72, 0.015, hue),
})

const white = color(1, 0, 0)
const mode = (...parts: Colors[]): ModeValues => ({ colors: Object.assign({}, ...parts) })

export const PRESETS: Record<PresetId, ThemeVersion> = {
  summer: {
    light: mode(
      brand(color(0.5, 0.09, 215), white),
      accent(color(0.95, 0.05, 90), color(0.33, 0.07, 70)),
      charts(
        color(0.55, 0.1, 215),
        color(0.62, 0.14, 65),
        color(0.57, 0.17, 35),
        color(0.55, 0.11, 160),
        color(0.45, 0.08, 250),
      ),
      { background: color(0.97, 0.012, 90) },
    ),
    dark: mode(
      night(230),
      brand(color(0.76, 0.11, 215), color(0.16, 0.02, 230)),
      accent(color(0.27, 0.04, 90), color(0.87, 0.1, 90)),
      charts(
        color(0.76, 0.11, 215),
        color(0.82, 0.14, 80),
        color(0.7, 0.16, 35),
        color(0.72, 0.12, 160),
        color(0.62, 0.1, 250),
      ),
    ),
  },
  valentine: {
    light: mode(
      brand(color(0.5, 0.18, 8), white),
      accent(color(0.95, 0.03, 0), color(0.34, 0.11, 5)),
      charts(
        color(0.56, 0.2, 8),
        color(0.65, 0.15, 350),
        color(0.45, 0.15, 15),
        color(0.62, 0.17, 30),
        color(0.45, 0.08, 330),
      ),
      { background: color(0.975, 0.008, 0) },
    ),
    dark: mode(
      night(350),
      brand(color(0.74, 0.15, 5), color(0.16, 0.03, 350)),
      accent(color(0.28, 0.05, 0), color(0.87, 0.08, 0)),
      charts(
        color(0.74, 0.15, 5),
        color(0.8, 0.11, 350),
        color(0.6, 0.17, 15),
        color(0.72, 0.15, 35),
        color(0.62, 0.1, 330),
      ),
    ),
  },
  christmas: {
    light: mode(
      brand(color(0.45, 0.11, 155), white),
      accent(color(0.95, 0.025, 25), color(0.38, 0.14, 25)),
      charts(
        color(0.5, 0.12, 155),
        color(0.52, 0.19, 27),
        color(0.62, 0.12, 80),
        color(0.38, 0.07, 160),
        color(0.45, 0.13, 15),
      ),
      { background: color(0.975, 0.008, 120) },
    ),
    dark: mode(
      night(165),
      brand(color(0.74, 0.14, 155), color(0.16, 0.03, 160)),
      accent(color(0.28, 0.06, 25), color(0.86, 0.08, 25)),
      charts(
        color(0.74, 0.14, 155),
        color(0.66, 0.19, 27),
        color(0.82, 0.12, 85),
        color(0.56, 0.08, 160),
        color(0.58, 0.14, 15),
      ),
    ),
  },
}
