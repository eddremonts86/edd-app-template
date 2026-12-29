import { z } from 'zod'
import { searchOneOf } from '@/shared/lib/table/search'

export const PANEL_TABS = ['ai', 'notices', 'account'] as const
export const SYSTEM_TABS = ['status', 'errors', 'people', 'activity'] as const

export const panelSearchSchema = z.object({ tab: searchOneOf(PANEL_TABS) })
export const systemSearchSchema = z.object({ tab: searchOneOf(SYSTEM_TABS) })
