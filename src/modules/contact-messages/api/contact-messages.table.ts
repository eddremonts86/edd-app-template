import type { QueryClient } from '@tanstack/react-query'
import type { TableQuery } from '@/shared/lib/table/query'
import { createRemoteCollection, perQueryClient } from '@/shared/ui/tables'
import { type ContactMessage, folderOf, type MessageStatus } from '../model/types'
import {
  type ContactMessageListInput,
  getContactMessagesFn,
  setContactMessageStatusFn,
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
      await setContactMessageStatusFn({ data: { id: row.id, status: row.status } })
      // The unread badge, the dashboard widget and the notification bell.
      void queryClient.invalidateQueries({ queryKey: contactMessageKeys.all })
    },
  }),
)

/** Optimistic while the row is loaded: it changes at once and reverts if the server refuses. */
export async function saveMessageStatus(
  queryClient: QueryClient,
  id: string,
  status: MessageStatus,
): Promise<void> {
  const collection = contactMessagesCollection(queryClient)
  if (collection.has(id)) {
    const saved = collection.update(id, (draft) => {
      draft.status = status
      draft.folder = folderOf(status)
    })
    await saved.isPersisted.promise
    return
  }
  // A message read in "Unread" is no longer among the rows, yet it is still open.
  await setContactMessageStatusFn({ data: { id, status } })
  await queryClient.invalidateQueries({ queryKey: contactMessageKeys.all })
}
