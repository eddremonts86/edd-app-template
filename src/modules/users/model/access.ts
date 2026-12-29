import type { AppRoleKey } from './permissions'

/** A role and what somebody can do in the end, their own exceptions included. */
export interface Access {
  role: AppRoleKey
  permissions: readonly string[]
}

/**
 * Whether the actor may change this account or hand out this role: only when it can do nothing the
 * actor cannot. Otherwise changing an account would be a way to gain what it holds.
 */
export function covers(actor: Access, target: Access): boolean {
  if (actor.role === 'super_admin') return true
  if (target.role === 'super_admin') return false
  return target.permissions.every((permission) => actor.permissions.includes(permission))
}

/** Setting how somebody else signs in needs more than being their equal. */
export function outranks(actor: Access, target: Access): boolean {
  if (actor.role === 'super_admin') return true
  return covers(actor, target) && !covers(target, actor)
}
