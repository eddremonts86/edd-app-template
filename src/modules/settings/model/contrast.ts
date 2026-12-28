import { contrastRatio } from './color'
import { completeMode } from './defaults'
import {
  type ColorToken,
  type ModeValues,
  THEME_MODES,
  type ThemeMode,
  type ThemeVersion,
} from './theme'

export interface ContrastRule {
  front: ColorToken
  back: ColorToken
  min: number
  /** A theme that misses a blocking rule cannot be applied or switched on. */
  blocks: boolean
}

const text = (front: ColorToken, back: ColorToken): ContrastRule => ({
  front,
  back,
  min: 4.5,
  blocks: true,
})

export const CONTRAST_RULES: ContrastRule[] = [
  text('foreground', 'background'),
  text('card-foreground', 'card'),
  text('popover-foreground', 'popover'),
  text('primary-foreground', 'primary'),
  text('secondary-foreground', 'secondary'),
  text('muted-foreground', 'muted'),
  text('muted-foreground', 'background'),
  text('muted-foreground', 'card'),
  text('accent-foreground', 'accent'),
  text('destructive-foreground', 'destructive'),
  text('sidebar-foreground', 'sidebar'),
  text('sidebar-primary-foreground', 'sidebar-primary'),
  text('sidebar-accent-foreground', 'sidebar-accent'),
  text('primary', 'background'),
  text('primary', 'card'),
  text('destructive', 'background'),
  text('destructive', 'card'),
  ...(['success', 'warning', 'info'] as const).flatMap((status) => [
    text(`${status}-foreground`, status),
    text(status, 'background'),
    text(status, 'card'),
  ]),
  { front: 'ring', back: 'background', min: 3, blocks: true },
  { front: 'ring', back: 'card', min: 3, blocks: true },
  // Charts are told apart by more than colour, so a miss only warns.
  ...([1, 2, 3, 4, 5] as const).map((n) => ({
    front: `chart-${n}` as const,
    back: 'card' as const,
    min: 3,
    blocks: false,
  })),
]

export const effectiveColors = (mode: ThemeMode, values: ModeValues) =>
  completeMode(mode, values).colors

/** The rules one mode misses, over Default for whatever it does not set. */
export function contrastFailures(mode: ThemeMode, values: ModeValues) {
  const colors = effectiveColors(mode, values)
  return CONTRAST_RULES.map((rule) => ({
    ...rule,
    ratio: contrastRatio(colors[rule.front], colors[rule.back], colors.background),
  })).filter((result) => result.ratio < result.min)
}

export const isReadable = (version: ThemeVersion) =>
  THEME_MODES.every((mode) => {
    const values = version[mode]
    return !values || contrastFailures(mode, values).every((failure) => !failure.blocks)
  })
