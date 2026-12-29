import { useTQMutation, useTQuery } from '@/shared/lib/query'
import type { ContactMessageInput } from './contact-messages.fn'
import {
  createContactMessageFn,
  getInboxNotificationsFn,
  markNotificationsReadFn,
} from './contact-messages.fn'

export const contactMessageKeys = {
  all: ['contact-messages'] as const,
  lists: () => [...contactMessageKeys.all, 'list'] as const,
  notifications: (limit: number) => [...contactMessageKeys.all, 'notifications', limit] as const,
}

export const useCreateContactMessage = () =>
  useTQMutation(['contact-messages', 'create'], (data: ContactMessageInput) =>
    createContactMessageFn({ data }),
  )

export const useInboxNotifications = (limit = 8) =>
  useTQuery(
    contactMessageKeys.notifications(limit),
    () => getInboxNotificationsFn({ data: { limit } }),
    { cache: 'realtime' as const },
  )

export const useMarkNotificationsRead = () =>
  useTQMutation(
    ['contact-messages', 'notifications-read'],
    (ids: string[]) => markNotificationsReadFn({ data: { ids } }),
    { invalidateKeys: [contactMessageKeys.all] },
  )
