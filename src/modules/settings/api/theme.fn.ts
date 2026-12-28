import { createServerFn } from '@tanstack/react-start'
import type { ActiveTheme } from '../model/theme'
import { readActiveTheme } from './theme-store.server'

/**
 * Public on purpose: every visitor needs the look of the app. It returns values
 * of active themes only, never names, drafts or themes not switched on.
 */
export const getActiveThemeFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ActiveTheme> => {
    try {
      return await readActiveTheme()
    } catch (error) {
      // No database, no custom look: the app still renders with its defaults.
      console.warn('Could not read the active theme:', error)
      return {}
    }
  },
)
