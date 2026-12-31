import type { TFunction } from 'i18next'
import type { ReactNode } from 'react'
import type { AppRoleKey } from '@/modules/users/model/permissions'
import { getEnabledModules } from './registry'
import type {
  AppModuleNavigationItem,
  SidebarRuntimeItem,
  SidebarRuntimeSection,
  ModuleActionId,
  ModuleBadgeId,
} from './types'

// A role made in the app is asked for by permission, never by rank.
const ROLE_RANK: Partial<Record<string, number>> = {
  user: 0,
  admin: 1,
  super_admin: 2,
}

function hasRequiredRole(requiredRole: AppRoleKey | undefined, userRole: AppRoleKey): boolean {
  if (!requiredRole) return true
  return (ROLE_RANK[userRole] ?? 0) >= (ROLE_RANK[requiredRole] ?? Infinity)
}

interface SidebarNavigationOptions {
  t: TFunction
  roleKey?: AppRoleKey
  /** Whether the reader holds a permission. Without it, items that ask for one stay hidden. */
  can?: (permission: string) => boolean
  actions?: Partial<Record<ModuleActionId, () => void>>
  badges?: Partial<Record<ModuleBadgeId, ReactNode>>
}

function isVisible(
  item: AppModuleNavigationItem,
  { roleKey = 'user', can }: Pick<SidebarNavigationOptions, 'roleKey' | 'can'>,
) {
  if (!hasRequiredRole(item.requiredRole, roleKey)) return false
  return !item.requiredPermission || Boolean(can?.(item.requiredPermission))
}

function toSidebarItem(
  item: AppModuleNavigationItem,
  t: TFunction,
  actions?: Partial<Record<ModuleActionId, () => void>>,
  badges?: Partial<Record<ModuleBadgeId, ReactNode>>,
): SidebarRuntimeItem {
  return {
    title: t(item.titleKey, { defaultValue: item.fallbackTitle }),
    url: item.to,
    icon: item.icon,
    onClick: item.action ? actions?.[item.action] : undefined,
    badge: item.badgeId ? badges?.[item.badgeId] : undefined,
  }
}

export function getSidebarNavigation(options: SidebarNavigationOptions): {
  main: SidebarRuntimeSection[]
  secondary: SidebarRuntimeItem[]
} {
  const { t, actions, badges } = options
  const mainSections = new Map<string, SidebarRuntimeSection>()
  const secondaryItems: Array<SidebarRuntimeItem & { order: number }> = []

  for (const module of getEnabledModules()) {
    for (const section of module.navigation ?? []) {
      const sortedItems = [...section.items]
        .filter((item) => isVisible(item, options))
        .sort((left, right) => (left.order ?? 0) - (right.order ?? 0))
      const runtimeItems = sortedItems.map((item) => toSidebarItem(item, t, actions, badges))

      // Settings sections are rendered by the settings page, not here.
      if (section.kind === 'settings') continue

      if (section.kind === 'secondary') {
        secondaryItems.push(
          ...runtimeItems.map((item, index) => ({ ...item, order: section.order * 100 + index })),
        )
        continue
      }

      const currentSection = mainSections.get(section.id)
      if (!currentSection) {
        mainSections.set(section.id, {
          title: section.title,
          order: section.order,
          items: runtimeItems,
        })
        continue
      }

      currentSection.items.push(...runtimeItems)
    }
  }

  return {
    main: [...mainSections.values()].sort((left, right) => left.order - right.order),
    secondary: secondaryItems.sort((left, right) => left.order - right.order),
  }
}

/**
 * The settings page's own navigation, contributed by modules.
 *
 * Sections are merged by id so a module can add an item to a group the settings
 * module already owns — the database tools belong under "Advanced", whose
 * description has always promised "DB, logs, tokens".
 *
 * How a section *looks* is not here: the settings page owns its labels and
 * icons, and a section whose items are all filtered out is not rendered at all.
 * That is what lets a clone disable a module and simply not see its group.
 */
/** A settings section keeps its id: the settings page merges by it. */
export interface SettingsRuntimeSection extends SidebarRuntimeSection {
  id: string
}

export function getSettingsNavigation(options: SidebarNavigationOptions): SettingsRuntimeSection[] {
  const { t } = options
  const sections = new Map<string, SettingsRuntimeSection>()

  for (const module of getEnabledModules()) {
    for (const section of module.navigation ?? []) {
      if (section.kind !== 'settings') continue

      const items = [...section.items]
        .filter((item) => isVisible(item, options))
        .sort((left, right) => (left.order ?? 0) - (right.order ?? 0))
        .map((item) => toSidebarItem(item, t))

      const existing = sections.get(section.id)
      if (existing) {
        existing.items.push(...items)
        continue
      }
      sections.set(section.id, {
        id: section.id,
        title: section.titleKey
          ? t(section.titleKey, { defaultValue: section.title })
          : section.title,
        order: section.order,
        items,
      })
    }
  }

  return [...sections.values()].sort((left, right) => left.order - right.order)
}

/**
 * Whether the reader may open a screen a module put in the navigation. The screen's data is
 * checked by the server again; this only keeps people off pages that would not work for them.
 */
export function canOpenPage(
  pathname: string,
  options: Pick<SidebarNavigationOptions, 'roleKey' | 'can'>,
) {
  const [closest] = getEnabledModules()
    .flatMap((module) => module.navigation ?? [])
    .flatMap((section) => section.items)
    .filter(({ to }) => to && (pathname === to || pathname.startsWith(`${to}/`)))
    .sort((left, right) => right.to!.length - left.to!.length)

  return !closest || isVisible(closest, options)
}

export function getDashboardPageTitle(pathname: string, t: TFunction): string {
  // The title lookup is read-only and role-blind on purpose, since the route guard decides who
  // gets there. A settings page still needs a breadcrumb too.
  const everything: SidebarNavigationOptions = { t, roleKey: 'super_admin', can: () => true }
  const { main, secondary } = getSidebarNavigation(everything)
  const settings = getSettingsNavigation(everything)
  const candidates = [
    ...main.flatMap((section) => section.items),
    ...secondary,
    ...settings.flatMap((section) => section.items),
  ].filter((item) => {
    if (!item.url) return false
    return item.url === '/dashboard'
      ? pathname === '/dashboard'
      : pathname === item.url || pathname.startsWith(`${item.url}/`)
  })

  const bestMatch = candidates.sort(
    (left, right) => (right.url?.length ?? 0) - (left.url?.length ?? 0),
  )[0]
  if (bestMatch) return bestMatch.title

  const lastSegment = pathname.split('/').filter(Boolean).pop() ?? 'dashboard'
  return t(`sidebar.main.${lastSegment}`, {
    defaultValue: lastSegment.charAt(0).toUpperCase() + lastSegment.slice(1),
  })
}
