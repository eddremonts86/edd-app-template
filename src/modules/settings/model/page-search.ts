import { z } from 'zod'
import { searchOneOf, searchText, tableSearch } from '@/shared/lib/table/search'

const AI_CONFIG_TABS = ['status', 'configurations', 'logs'] as const

/** The table of the AI logs. */
export const aiAuditSearchSchema = z.object({
  ...tableSearch(['timestamp', 'locale', 'providerId', 'user', 'durationMs']),
  providerId: searchText,
  locale: searchText,
  status: searchText,
})

export const aiConfigSearchSchema = z.object({
  tab: searchOneOf(AI_CONFIG_TABS),
})
