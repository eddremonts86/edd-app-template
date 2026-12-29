/** E-mail clients know no CSS variables, so messages get the live light theme as hex. */
import { oklchToHex } from '../model/color'
import { completeMode } from '../model/defaults'
import { readActiveTheme } from './theme-store.server'

export async function readEmailColors() {
  const theme = await readActiveTheme()
  const { colors } = completeMode('light', theme.light ?? {})
  return {
    background: oklchToHex(colors.background),
    foreground: oklchToHex(colors.foreground),
    card: oklchToHex(colors.card),
    border: oklchToHex(colors.border),
    primary: oklchToHex(colors.primary),
    primaryForeground: oklchToHex(colors['primary-foreground']),
    mutedForeground: oklchToHex(colors['muted-foreground']),
  }
}
