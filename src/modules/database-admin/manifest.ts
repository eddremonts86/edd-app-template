import { IconDatabase } from '@tabler/icons-react'
import type { AppModuleManifest } from '@/modules/core/types'

export const databaseAdminModule: AppModuleManifest = {
  id: 'database-admin',
  title: 'Database Administration',
  description:
    'Tools for managing database connection profiles, running migrations, and inspecting an audit trail.',
  enabledByDefault: true,
  permissions: [
    {
      // Nobody but a super admin starts with these: they reach all the data of the app.
      resource: 'database',
      actions: {
        read: { defaultRoles: [] },
        manage_connections: { defaultRoles: [] },
        run_migrations: { defaultRoles: [] },
      },
    },
  ],
  routes: [{ path: '/dashboard/settings/database', kind: 'page' }],
  navigation: [
    {
      // Merges into the settings page's "Advanced" group, beside the dev tools.
      id: 'system',
      title: 'Advanced',
      kind: 'settings',
      order: 70,
      items: [
        {
          id: 'database-admin',
          titleKey: 'databaseAdmin.nav.title',
          fallbackTitle: 'Database',
          to: '/dashboard/settings/database',
          icon: IconDatabase,
          requiredPermission: 'database.read',
          order: 10,
        },
      ],
    },
  ],
}
