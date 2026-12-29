import { useTQuery, useTQMutation } from '@/shared/lib/query'
import type { User } from '../model/types'
import { type UserInput, createUserFn, getUserByIdFn, getUsersFn, updateUserFn } from './users.fn'

export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  lookup: (params: { limit: number }) => [...userKeys.lists(), 'lookup', params] as const,
  details: () => [...userKeys.all, 'detail'] as const,
  detail: (id: string) => [...userKeys.details(), id] as const,
}

export const useUsers = (limit = 1000, options?: { enabled?: boolean }) =>
  useTQuery(
    userKeys.lookup({ limit }),
    () => getUsersFn({ data: { limit } }).then((res) => res?.data || []),
    { cache: 'stable' as const, enabled: options?.enabled !== false },
  )

export const useUserById = (id: string) =>
  useTQuery<User | null>(userKeys.detail(id), () => getUserByIdFn({ data: id }), {
    enabled: Boolean(id),
  })

export const useCreateUser = () =>
  useTQMutation(['users', 'create'], (data: UserInput) => createUserFn({ data }), {
    invalidateKeys: [userKeys.all],
  })

export const useUpdateUser = () =>
  useTQMutation(
    ['users', 'update'],
    ({ id, data }: { id: string; data: Partial<UserInput> }) =>
      updateUserFn({ data: { id, data } }),
    { invalidateKeys: [userKeys.all] },
  )
