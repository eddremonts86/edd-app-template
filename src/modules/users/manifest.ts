import { IconShieldLock, IconUsers } from '@tabler/icons-react'
import type { AppModuleManifest } from '@/modules/core/types'

export const usersModule: AppModuleManifest = {
  id: 'users',
  title: 'Users',
  description: 'User directory, profile state, and workforce administration for the workspace.',
  legacyFeatureKeys: ['Users'],
  permissions: [
    {
      resource: 'users',
      actions: {
        read: { defaultRoles: ['admin'], chat: ['admin'] },
        create: { defaultRoles: ['admin'], chat: ['admin'] },
        update: { defaultRoles: ['admin'], chat: ['admin'] },
        delete: { defaultRoles: [], chat: [] },
        // Somebody else's password or email is their account: super admins unless granted.
        set_credentials: { defaultRoles: [] },
        assign_role: { defaultRoles: ['admin'] },
        export: { defaultRoles: ['admin'] },
      },
    },
  ],
  routes: [
    { path: '/dashboard/settings/users', kind: 'page' },
    { path: '/dashboard/settings/permissions', kind: 'page' },
  ],
  navigation: [
    {
      id: 'access',
      title: 'Access',
      titleKey: 'settings.nav.access',
      kind: 'settings',
      order: 50,
      items: [
        {
          id: 'users',
          titleKey: 'sidebar.main.users',
          fallbackTitle: 'Users',
          to: '/dashboard/settings/users',
          icon: IconUsers,
          order: 10,
          requiredPermission: 'users.read',
        },
        {
          id: 'permissions',
          titleKey: 'settings.nav.permissions',
          fallbackTitle: 'Permissions',
          to: '/dashboard/settings/permissions',
          icon: IconShieldLock,
          order: 20,
          // Not a permission: nobody can be granted the page that grants them.
          requiredRole: 'super_admin',
        },
      ],
    },
  ],
  widgets: [
    {
      id: 'directory-stats',
      titleKey: 'dashboard.widgets.userStats',
      fallbackTitle: 'User Directory',
      fallbackDescription: 'Team headcount and top departments.',
      defaultVisible: true,
      defaultOrder: 80,
      size: 'sm',
      component: () =>
        import('./components/UserDirectoryStatsWidget').then((m) => ({
          default: m.UserDirectoryStatsWidget,
        })),
    },
  ],
}
