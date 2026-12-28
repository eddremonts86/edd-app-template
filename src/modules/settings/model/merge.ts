import type { ParsedCss } from './css'
import { completeMode } from './defaults'
import { type ModeValues, THEME_MODES, type ThemeMode, type ThemeVersion } from './theme'

/** Only what differs from Default is kept, so later Default changes still reach the theme. */
function differing(mode: ThemeMode, values: ModeValues): ModeValues {
  const base = completeMode(mode, {})
  const keep = (all: Record<string, unknown>, given: object = {}) =>
    Object.fromEntries(
      Object.entries(given).filter(
        ([key, value]) => JSON.stringify(value) !== JSON.stringify(all[key]),
      ),
    )
  return { colors: keep(base.colors, values.colors), shadows: keep(base.shadows, values.shadows) }
}

/** Pasted values over the draft, for the modes the theme covers. */
export function mergeCss(draft: ThemeVersion, parsed: ParsedCss) {
  const next: ThemeVersion = { ...draft, radius: parsed.radius ?? draft.radius }
  let count = 0
  for (const mode of THEME_MODES) {
    const current = draft[mode]
    const pasted = parsed[mode]
    if (!current || !pasted) continue
    count += Object.keys(pasted.colors ?? {}).length + Object.keys(pasted.shadows ?? {}).length
    next[mode] = differing(mode, {
      colors: { ...current.colors, ...pasted.colors },
      shadows: { ...current.shadows, ...pasted.shadows },
    })
  }
  return { draft: next, count }
}
