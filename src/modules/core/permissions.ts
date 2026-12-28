import { moduleRegistry } from './registry'

/** Every permission a module declares, with the roles that start with it. */
export const permissionCatalogue: ReadonlyMap<string, readonly string[]> = new Map(
  moduleRegistry.flatMap((module) =>
    module.permissions.flatMap(({ resource, actions }) =>
      Object.entries(actions).map(
        ([action, { defaultRoles }]) => [`${resource}.${action}`, defaultRoles] as const,
      ),
    ),
  ),
)

/** What a role can do while nobody has changed it. */
export function hasDefaultPermission(role: string, permission: string): boolean {
  if (role === 'super_admin') return true
  return permissionCatalogue.get(permission)?.includes(role) ?? false
}
