export type ContactProjectType = 'saas' | 'landing' | 'webapp'

export const MESSAGE_STATUSES = ['new', 'read', 'archived'] as const
export type MessageStatus = (typeof MESSAGE_STATUSES)[number]

/** Everything not archived is in the inbox. */
export const MESSAGE_FOLDERS = ['inbox', 'archived'] as const
export type MessageFolder = (typeof MESSAGE_FOLDERS)[number]
export const folderOf = (status: MessageStatus): MessageFolder =>
  status === 'archived' ? 'archived' : 'inbox'

export interface ContactMessage {
  id: string
  email: string
  projectType: ContactProjectType | string
  message: string | null
  status: MessageStatus
  folder: MessageFolder
  createdAt: string
  updatedAt: string
}

export interface ContactNotification {
  id: string
  title: string
  body: string
  link: string | null
  entityId: string | null
  isRead: boolean
  createdAt: string
}

export interface ContactMessagesListResponse {
  data: Array<ContactMessage & { _sort: Record<string, string> }>
  totalCount: number
  unreadCount: number
}
