import { UserPlus } from 'lucide-react'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CreateUserAction {
  type: 'create_user'
  data: {
    name: string
    email: string
    role: 'admin' | 'user'
    avatar: string
    createdAt?: string
  }
}

export interface UpdateUserAction {
  type: 'update_user'
  id: string
  data: Partial<CreateUserAction['data']>
}

export interface DeleteUserAction {
  type: 'delete_user'
  id: string
}

export type ActionPayload = CreateUserAction | UpdateUserAction | DeleteUserAction

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export type ActionVerb = 'create' | 'update' | 'delete'

export function getActionVerb(type: string): ActionVerb {
  if (type.startsWith('update_')) return 'update'
  if (type.startsWith('delete_')) return 'delete'
  return 'create'
}

export function getEntityKey(type: string): string {
  return type.replace(/^(create_|update_|delete_)/, '')
}

export function parseActionPayload(json: string): ActionPayload | null {
  try {
    const parsed = JSON.parse(json)
    if (!parsed || typeof parsed.type !== 'string') return null

    const verb = getActionVerb(parsed.type)

    if (verb === 'create' && parsed.data) {
      return parsed as ActionPayload
    }
    if (verb === 'update' && parsed.id && parsed.data) {
      return parsed as ActionPayload
    }
    if (verb === 'delete' && parsed.id) {
      return parsed as ActionPayload
    }
    return null
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Visual Configuration
// ---------------------------------------------------------------------------

export const ENTITY_ICONS = {
  user: UserPlus,
} as const

export interface EntityConfig {
  color: string
  bgColor: string
  borderColor: string
}

export const ENTITY_CONFIGS: Record<string, EntityConfig> = {
  user: {
    color: 'from-emerald-500 to-green-600',
    bgColor: 'bg-emerald-50 dark:bg-emerald-950/30',
    borderColor: 'border-emerald-200 dark:border-emerald-800',
  },
} as const

export const DELETE_VISUAL = {
  color: 'from-red-500 to-rose-600',
  bgColor: 'bg-red-50 dark:bg-red-950/30',
  borderColor: 'border-red-200 dark:border-red-800',
}

export const UPDATE_VISUAL = {
  color: 'from-cyan-500 to-teal-600',
  bgColor: 'bg-cyan-50 dark:bg-cyan-950/30',
  borderColor: 'border-cyan-200 dark:border-cyan-800',
}

export function hashAction(json: string): string {
  let h = 0
  for (let i = 0; i < json.length; i++) {
    h = (Math.imul(31, h) + json.charCodeAt(i)) | 0
  }
  return String(h)
}
