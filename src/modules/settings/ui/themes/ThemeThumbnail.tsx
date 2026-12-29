import type { CSSProperties } from 'react'
import { effectiveColors } from '../../model/contrast'
import { type ModeValues, oklchToCss, type ThemeMode } from '../../model/theme'

const BARS = ['h-3/5 bg-chart-1', 'h-full bg-chart-2', 'h-2/5 bg-chart-3', 'h-3/4 bg-chart-4']

/**
 * The app in miniature, in a theme's own colors. The utilities read `--color-*`, so
 * setting those on the box is enough to paint one mode of one theme inside another.
 * Everything tightens in a small box, so the chart colors never get squeezed out.
 */
export function ThemeThumbnail({
  mode,
  values = {},
}: Readonly<{ mode: ThemeMode; values?: ModeValues }>) {
  const colors = Object.fromEntries(
    Object.entries(effectiveColors(mode, values)).map(([token, color]) => [
      `--color-${token}`,
      oklchToCss(color),
    ]),
  ) as CSSProperties

  return (
    <div
      aria-hidden
      // ds-allow: only sets variables, with colors that live in the database.
      style={colors}
      className="@container flex aspect-video overflow-hidden rounded-lg border border-border bg-background"
    >
      <div className="flex w-1/4 flex-col gap-1 border-r border-sidebar-border bg-sidebar p-1 @min-[9rem]:gap-1.5 @min-[9rem]:p-2">
        <span className="mb-0.5 h-1 w-3/5 rounded-full bg-sidebar-foreground" />
        <span className="flex h-1.5 items-center rounded-full bg-sidebar-accent px-1 @min-[9rem]:h-2.5">
          <span className="h-0.5 w-3/5 rounded-full bg-sidebar-accent-foreground" />
        </span>
        <span className="h-1 w-4/5 rounded-full bg-sidebar-foreground/30" />
        <span className="h-1 w-3/5 rounded-full bg-sidebar-foreground/30" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 p-1 @min-[9rem]:gap-1.5 @min-[9rem]:p-2">
        <span className="h-1 w-2/5 shrink-0 @min-[9rem]:h-1.5 rounded-full bg-foreground" />
        <div className="flex min-h-0 flex-1 flex-col gap-1 rounded-sm border border-border bg-card p-1 @min-[9rem]:gap-1.5 @min-[9rem]:p-1.5">
          <span className="h-0.5 w-3/4 shrink-0 @min-[9rem]:h-1 rounded-full bg-muted-foreground/50" />
          <div className="flex min-h-0 flex-1 items-end gap-1">
            {BARS.map((bar) => (
              <span key={bar} className={`flex-1 rounded-xs ${bar}`} />
            ))}
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          <span className="h-1.5 w-1/4 rounded-full bg-primary @min-[9rem]:h-2.5" />
          <span className="h-1.5 w-1/5 rounded-full bg-secondary @min-[9rem]:h-2.5" />
        </div>
      </div>
    </div>
  )
}
