import type { QueryClient } from '@tanstack/react-query'
import type { TableQuery } from '@/shared/lib/table/query'
import { createRemoteCollection, perQueryClient } from '@/shared/ui/tables'
import type { ContactMessage } from '../model/types'
import {
  type ContactMessageListInput,
  getContactMessagesFn,
  markContactMessageReadFn,
} from './contact-messages.fn'
import { contactMessageKeys } from './contact-messages.queries'

export type ContactMessageRow = ContactMessage & { _sort: Record<string, string> }

export const contactMessagesSource = {
  totalKey: [...contactMessageKeys.lists(), 'total'],
  fetchPage: (query: TableQuery, signal?: AbortSignal) =>
    getContactMessagesFn({ data: query as ContactMessageListInput, signal }),
  exportPath: '/api/contact-messages/export',
}

export const contactMessagesCollection = perQueryClient((queryClient: QueryClient) =>
  createRemoteCollection<ContactMessageRow>({
    queryClient,
    queryKey: [...contactMessageKeys.lists(), 'table'],
    defaultSort: { sort: 'createdAt', direction: 'desc' },
    fetchRows: async (query, signal) => (await contactMessagesSource.fetchPage(query, signal)).data,
    update: async (row) => {
      await markContactMessageReadFn({ data: { id: row.id, read: row.status === 'read' } })
      // The unread badge, the dashboard widget and the notification bell.
      void queryClient.invalidateQueries({ queryKey: contactMessageKeys.all })
    },
  }),
)
