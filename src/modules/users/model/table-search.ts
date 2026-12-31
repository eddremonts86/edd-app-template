import { z } from 'zod'
import { searchOneOf, searchText, tableSearch } from '@/shared/lib/table/search'

export const usersSearchSchema = z.object({
  ...tableSearch(['name', 'roleKey', 'provider', 'createdAt']),
  roleKey: searchText,
  provider: searchOneOf(['local', 'clerk', 'better-auth']),
})
