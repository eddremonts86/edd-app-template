import { z } from 'zod'
import { searchOneOf, searchText, tableSearch } from '@/shared/lib/table/search'
import { MESSAGE_FOLDERS } from './types'

export const contactMessagesSearchSchema = z.object({
  ...tableSearch(['email', 'createdAt', 'projectType', 'status']),
  folder: searchOneOf(MESSAGE_FOLDERS),
  status: searchOneOf(['new', 'read']),
  /** The message being read. */
  message: searchText,
  projectType: searchOneOf(['saas', 'landing', 'webapp']),
})

/** What the inbox shows until a folder is picked. */
export const INBOX_FILTERS: Record<string, string> = { folder: 'inbox' }
