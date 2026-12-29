import { z } from 'zod'
import { searchOneOf, tableSearch } from '@/shared/lib/table/search'

export const usersSearchSchema = z.object({
  ...tableSearch(['name', 'roleKey', 'provider', 'createdAt']),
  roleKey: searchOneOf(['user', 'admin', 'super_admin']),
  provider: searchOneOf(['local', 'clerk', 'better-auth']),
})
