/**
 * Template User type — extend with app-specific fields in your derived app.
 */
import type { AppRoleKey } from './permissions'

export interface User {
  id: string
  name: string
  email: string
  avatar: string | null
  authUserId?: string | null
  provider?: 'better-auth' | 'clerk' | 'local'
  roleKey?: AppRoleKey
  /** Set on the signed-in user only: what they may do. */
  permissions?: string[]
  /** In the directory: whether the reader may change this account, and how it signs in. */
  mayEdit?: boolean
  maySetSignIn?: boolean
  createdAt: string
  updatedAt?: string
}
