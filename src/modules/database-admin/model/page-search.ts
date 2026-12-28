import { z } from 'zod'
import { searchOneOf, searchText, tableSearch } from '@/shared/lib/table/search'

const DATABASE_TABS = ['profiles', 'migrations', 'audit'] as const

/** One tab, and so one table, is on screen at a time: they share `q`, `sort` and `dir`. */
export const databaseAdminSearchSchema = z.object({
  tab: searchOneOf(DATABASE_TABS),
  ...tableSearch([
    'label',
    'target',
    'lastTestedAt',
    'file',
    'state',
    'appliedAt',
    'timestamp',
    'actor',
    'action',
    'result',
  ]),
  // Filters of the migrations tab, then of the audit tab.
  state: searchOneOf(['applied', 'pending']),
  action: searchText,
  result: searchOneOf(['ok', 'error']),
})
