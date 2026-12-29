import { z } from 'zod'
import { searchOneOf, searchText, tableSearch } from '@/shared/lib/table/search'

const AI_CONFIG_TABS = ['status', 'configurations', 'logs'] as const

/** The language audit table, on its own page and in the logs tab. */
export const aiAuditSearchSchema = z.object({
  ...tableSearch(['timestamp', 'locale', 'providerId']),
  providerId: searchText,
  locale: searchText,
})

export const aiConfigSearchSchema = aiAuditSearchSchema.extend({
  tab: searchOneOf(AI_CONFIG_TABS),
})
