import type { QueryClient } from '@tanstack/react-query'
import type { TableQuery } from '@/shared/lib/table/query'
import { type RemoteSource, createRemoteCollection, perQueryClient } from '@/shared/ui/tables'
import type { User } from '../model/types'
import { type UserListInput, deleteUserFn, getUsersFn } from './users.fn'
import { userKeys } from './users.queries'

export type UserRow = User & { _sort: Record<string, string> }

export const usersSource: RemoteSource<UserRow> = {
  totalKey: [...userKeys.lists(), 'total'],
  fetchPage: (query: TableQuery, signal?: AbortSignal) =>
    getUsersFn({ data: query as UserListInput, signal }),
  exportPath: '/api/users/export',
}

export const usersCollection = perQueryClient((queryClient: QueryClient) =>
  createRemoteCollection<UserRow>({
    queryClient,
    queryKey: [...userKeys.lists(), 'table'],
    defaultSort: { sort: 'createdAt', direction: 'desc' },
    fetchRows: async (query, signal) => (await usersSource.fetchPage(query, signal)).data,
    remove: async (id) => {
      await deleteUserFn({ data: id })
      void queryClient.invalidateQueries({ queryKey: userKeys.all })
    },
  }),
)
