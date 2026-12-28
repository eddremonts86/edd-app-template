import { z } from 'zod'
import { searchOneOf, tableSearch } from '@/shared/lib/table/search'

export const contactMessagesSearchSchema = z.object({
  ...tableSearch(['email', 'createdAt', 'projectType', 'status']),
  status: searchOneOf(['new', 'read']),
  projectType: searchOneOf(['saas', 'landing', 'webapp']),
})
