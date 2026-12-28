import { IconSettings, IconShieldLock } from '@tabler/icons-react'
import type { AppModuleManifest } from '@/modules/core/types'

export const settingsModule: AppModuleManifest = {
  id: 'settings',
  title: 'Settings',
  description: 'System and application configuration surfaces for the template.',
  legacyFeatureKeys: ['Settings'],
  permissions: [
    {
      resource: 'site_settings',
      actions: { read: { defaultRoles: ['admin'] }, update: { defaultRoles: ['admin'] } },
    },
  ],
  routes: [
    { path: '/dashboard/settings', kind: 'page' },
    { path: '/dashboard/settings/system', kind: 'page' },
    { path: '/dashboard/settings/ia_config', kind: 'page' },
    { path: '/dashboard/settings/permissions', kind: 'page' },
    { path: '/dashboard/settings/themes', kind: 'page' },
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
          id: 'permissions',
          titleKey: 'settings.nav.permissions',
          fallbackTitle: 'Permissions',
          icon: IconShieldLock,
          to: '/dashboard/settings/permissions',
          // Not a permission: nobody can be granted the page that grants them.
          requiredRole: 'super_admin',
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
          id: 'settings',
          titleKey: 'sidebar.main.settings',
          fallbackTitle: 'Settings',
          to: '/dashboard/settings',
          icon: IconSettings,
          order: 30,
        },
      ],
    },
  ],
  widgets: [
    {
      id: 'quick-settings',
      titleKey: 'dashboard.widgets.quickSettings',
      fallbackTitle: 'Quick Settings',
      fallbackDescription: 'Adjust appearance and language instantly.',
      defaultVisible: true,
      defaultOrder: 90,
      size: 'sm',
      component: () =>
        import('./components/QuickSettingsWidget').then((m) => ({
          default: m.QuickSettingsWidget,
        })),
    },
    {
      id: 'ai-status',
      titleKey: 'dashboard.widgets.aiStatus',
      fallbackTitle: 'AI Providers',
      fallbackDescription: 'Connection status of configured AI providers.',
      defaultVisible: true,
      defaultOrder: 95,
      size: 'sm',
      component: () =>
        import('./components/AiStatusWidget').then((m) => ({
          default: m.AiStatusWidget,
        })),
    },
  ],
}
