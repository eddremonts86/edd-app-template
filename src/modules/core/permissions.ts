import { moduleRegistry } from './registry'

/**
 * Every permission a module declares, with the roles that start with it. An action the chat offers
 * appears twice: `users.read`, and `chat:users.read` for doing it through the chat.
 */
export const permissionCatalogue: ReadonlyMap<string, readonly string[]> = new Map(
  moduleRegistry.flatMap((module) =>
    module.permissions.flatMap(({ resource, actions }) =>
      Object.entries(actions).flatMap(([action, { defaultRoles, chat }]) => {
        const id = `${resource}.${action}`
        const own = [id, defaultRoles] as const
        return chat ? [own, [`chat:${id}`, chat] as const] : [own]
      }),
    ),
  ),
)

/** What a role can do while nobody has changed it. */
export function hasDefaultPermission(role: string, permission: string): boolean {
  if (role === 'super_admin') return true
  return permissionCatalogue.get(permission)?.includes(role) ?? false
}
