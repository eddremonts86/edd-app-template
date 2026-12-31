import { IconDashboard, IconHeartbeat } from '@tabler/icons-react'
import type { AppModuleManifest } from '@/modules/core/types'

export const dashboardModule: AppModuleManifest = {
  id: 'dashboard',
  title: 'Dashboard Shell',
  description: 'Workspace shell, protected layout, and the main dashboard entry route.',
  permissions: [{ resource: 'system', actions: { read: { defaultRoles: ['admin'] } } }],
  routes: [
    { path: '/dashboard', kind: 'layout' },
    { path: '/dashboard', kind: 'page' },
    { path: '/dashboard/system', kind: 'page' },
  ],
  navigation: [
    {
      id: 'core',
      title: 'Core',
      kind: 'main',
      order: 10,
      items: [
        {
          id: 'dashboard-home',
          titleKey: 'sidebar.main.dashboard',
          fallbackTitle: 'Dashboard',
          to: '/dashboard',
          icon: IconDashboard,
          order: 20,
        },
      ],
    },
    {
      id: 'administration',
      title: 'Administration',
      kind: 'main',
      order: 40,
      items: [
        {
          id: 'system-info',
          titleKey: 'sidebar.main.systemInfo',
          fallbackTitle: 'System info',
          to: '/dashboard/system',
          icon: IconHeartbeat,
          order: 25,
          requiredPermission: 'system.read',
        },
      ],
    },
  ],
  widgets: [
    {
      id: 'stats-cards',
      titleKey: 'dashboard.widgets.statsCards',
      fallbackTitle: 'Stats Cards',
      fallbackDescription: 'Key financial metrics at a glance',
      defaultVisible: true,
      defaultOrder: 10,
      size: 'full',
      component: () =>
        import('./components/DashboardPage').then((m) => ({ default: m.DashboardPage })),
    },
  ],
}
