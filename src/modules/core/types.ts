import type { Icon } from '@tabler/icons-react'
import type { ComponentType, ReactNode } from 'react'
import type { AppRoleKey } from '@/modules/users/model/permissions'

export type AppModuleRouteKind = 'page' | 'layout' | 'api'
/**
 * Where a module's navigation entry belongs.
 *
 * `settings` puts it inside the settings page's own nav rather than the
 * sidebar. Billing and the database tools were sitting in the sidebar footer
 * beside Help, which reads as "utilities" when both are settings — one of them
 * is literally a `/dashboard/settings/*` route.
 */
export type ModuleNavigationKind = 'main' | 'secondary' | 'settings'
export type ModuleActionId = 'open-ai-search'
export type ModuleBadgeId = 'pending-transactions' | 'over-budget'
export type WidgetSize = 'sm' | 'md' | 'lg' | 'full'

export interface WidgetDefinition {
  /** Unique id scoped to the module, e.g. 'expense-distribution' */
  id: string
  /** Owning module id — filled automatically by the registry */
  moduleId?: string
  /** i18n key for the widget title */
  titleKey: string
  /** Fallback title when i18n key is missing */
  fallbackTitle: string
  /** Optional description for the configurator UI */
  descriptionKey?: string
  fallbackDescription?: string
  /** Lazy component loader */
  component: () => Promise<{ default: ComponentType }>
  /** Whether the widget is visible by default (default: true) */
  defaultVisible?: boolean
  /** Default ordering hint — lower numbers appear first */
  defaultOrder?: number
  /** Layout size hint */
  size?: WidgetSize
}

export interface AppModuleRouteDefinition {
  path: string
  kind: AppModuleRouteKind
}

export interface AppModuleNavigationItem {
  id: string
  titleKey: string
  fallbackTitle: string
  icon: Icon
  to?: string
  action?: ModuleActionId
  badgeId?: ModuleBadgeId
  order?: number
  /** Minimum role, for what no switch can grant. */
  requiredRole?: AppRoleKey
  /** Shown to whoever holds this permission, such as `users.read`. */
  requiredPermission?: string
}

export interface AppModuleNavigationSection {
  id: string
  title: string
  /** Translated section label; `title` is the fallback. */
  titleKey?: string
  kind: ModuleNavigationKind
  order: number
  items: AppModuleNavigationItem[]
}

/**
 * What a module needs from the environment before it can do its job.
 *
 * A module can be enabled and unconfigured at the same time, and the two are
 * different states (docs/architecture/integration-conventions.md §1): disabled
 * means the surface does not exist, unconfigured means it exists and says so.
 * Only modules that talk to a third party declare this; everything else is
 * always configured.
 */
export interface AppModuleCapability {
  /** Every one of these must be present and non-empty for the module to count as configured. */
  requires: string[]
  /** Unlocks extra behaviour, but the module works without it. */
  optional?: string[]
  /** i18n key for the sentence shown when the module is on but unconfigured. */
  unconfiguredKey: string
}

export interface AppModulePermission {
  resource: string
  /**
   * Each action and the roles that have it until someone changes it.
   * Super admin always has everything.
   */
  actions: Record<
    string,
    {
      defaultRoles: ReadonlyArray<'admin' | 'user'>
      /**
       * Set when the AI chat can do this too: the roles whose chat starts with it. The chat also
       * needs the person to hold the action itself.
       */
      chat?: ReadonlyArray<'admin' | 'user'>
    }
  >
}

export interface AppModuleManifest {
  id: string
  title: string
  description: string
  enabledByDefault?: boolean
  dependencies?: string[]
  tags?: string[]
  legacyFeatureKeys?: string[]
  routes: AppModuleRouteDefinition[]
  /** Required, so a new module cannot forget them. Empty when it protects nothing. */
  permissions: AppModulePermission[]
  navigation?: AppModuleNavigationSection[]
  widgets?: WidgetDefinition[]
  /** Omit for modules with no third-party dependency — they are always configured. */
  capability?: AppModuleCapability
}

export interface SidebarRuntimeItem {
  title: string
  url?: string
  icon: Icon
  onClick?: () => void
  badge?: ReactNode
}

export interface SidebarRuntimeSection {
  title: string
  order: number
  items: SidebarRuntimeItem[]
}
