import {
  IconAdjustmentsHorizontal,
  IconCode,
  IconRobot,
  IconActivity,
  IconTool,
  IconPalette,
  IconShare,
  IconColorSwatch,
  IconSparkles,
} from '@tabler/icons-react'
import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { getSettingsNavigation } from '@/modules'
import { useCurrentUser } from '@/modules/users'
import { cn } from '@/shared/lib/utils'
import { NoAccess } from '@/shared/ui/NoAccess'

interface NavItem {
  label: string
  to: string
  icon: React.ElementType
  /** Per item: the two AI pages ask for different permissions. */
  visible: boolean
}

interface NavSection {
  id: string
  label: string
  description: string
  icon: React.ElementType
  items: NavItem[]
  /** Explicit, because modules contribute sections that must land somewhere. */
  order: number
  defaultOpen?: boolean
}

export function SettingsLayout() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const { roleKey, can } = useCurrentUser()

  const canConfigureAi = can('ai_settings.update')
  const canAccessBranding = can('site_settings.update')
  const canReadAiLogs = can('ai_log.read')

  // From what everyone changes to what few should touch. Modules land in between by
  // their own order: access at 50, billing at 60.
  const sections: NavSection[] = [
    {
      id: 'config',
      order: 10,
      label: t('settings.nav.config'),
      description: t('settings.nav.configDesc'),
      icon: IconAdjustmentsHorizontal,
      defaultOpen: canConfigureAi ? undefined : true,
      items: [
        {
          label: t('settings.nav.appearance'),
          to: '/dashboard/settings/system',
          icon: IconColorSwatch,
          visible: true,
        },
      ],
    },
    {
      id: 'branding',
      order: 20,
      label: t('settings.nav.branding'),
      description: t('settings.nav.brandingDesc'),
      icon: IconPalette,
      items: [
        {
          label: t('settings.nav.socialLinks'),
          to: '/dashboard/settings/site_settings',
          icon: IconShare,
          visible: canAccessBranding,
        },
      ],
    },
    {
      id: 'ai',
      order: 30,
      label: t('settings.nav.ai'),
      description: t('settings.nav.aiDesc'),
      icon: IconSparkles,
      items: [
        {
          label: t('settings.nav.aiConfig'),
          to: '/dashboard/settings/ia_config',
          icon: IconRobot,
          visible: canConfigureAi,
        },
        {
          label: t('settings.nav.aiLogs'),
          to: '/dashboard/settings/ai_logs',
          icon: IconActivity,
          visible: canReadAiLogs,
        },
      ],
    },
    {
      id: 'system',
      order: 70,
      label: t('settings.nav.system'),
      description: t('settings.nav.systemDesc'),
      icon: IconCode,
      items: [
        {
          label: t('settings.nav.devTools'),
          to: '/dashboard/settings/dev_tools',
          icon: IconTool,
          visible: can('dev_tools.use'),
        },
      ],
    },
  ]

  /**
   * Modules put their own entries here rather than in the sidebar footer, which
   * is where billing and the database tools used to sit — beside Help, reading
   * as utilities when both are settings.
   *
   * A section id the layout already owns absorbs the items; an id it does not
   * becomes a section of its own, labelled by the manifest and wearing its first
   * item's icon. Nothing about a module is named here, so a clone that disables
   * one simply has one group fewer.
   */
  const moduleSections = getSettingsNavigation({ t, roleKey, can })

  for (const moduleSection of moduleSections) {
    const items: NavItem[] = moduleSection.items
      .filter((item) => item.url && item.icon)
      .map((item) => ({ label: item.title, to: item.url!, icon: item.icon!, visible: true }))

    if (items.length === 0) continue

    const own = sections.find((section) => section.id === moduleSection.id)
    if (own) {
      own.items.push(...items)
      continue
    }

    sections.push({
      id: moduleSection.id,
      order: moduleSection.order,
      label: moduleSection.title,
      description: '',
      icon: items[0]!.icon,
      items,
    })
  }

  const visibleSections = sections
    .map((section) => ({ ...section, items: section.items.filter((item) => item.visible) }))
    .filter((section) => section.items.length > 0)
    .sort((left, right) => left.order - right.order)

  // An address typed by hand is as closed as its missing link.
  const closed = sections.some((section) =>
    section.items.some((item) => !item.visible && pathname.startsWith(item.to)),
  )

  return (
    // Every page brings its own header. One with a table takes the height of the window.
    <div className="group/settings flex w-full flex-col pb-6 md:has-[[data-table-page]]:h-full md:has-[[data-table-page]]:min-h-0 md:has-[[data-table-page]]:pb-0">
      {/* Single column on phones: a 208px shrink-0 rail beside the content left
          it 103px wide at 375px, which clipped every settings card. */}
      <div className="flex flex-col gap-6 md:flex-row md:gap-8 md:items-start md:group-has-[[data-table-page]]/settings:min-h-0 md:group-has-[[data-table-page]]/settings:flex-1 md:group-has-[[data-table-page]]/settings:items-stretch">
        {/* Left nav */}
        <nav className="flex flex-col gap-1 md:w-52 md:shrink-0 md:overflow-y-auto">
          {visibleSections.map((section) => (
            <SettingsNavSection key={section.id} section={section} currentPath={pathname} />
          ))}
        </nav>

        {/* Content */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {closed ? <NoAccess /> : <Outlet />}
        </div>
      </div>
    </div>
  )
}

function SettingsNavSection({
  section,
  currentPath,
}: Readonly<{
  section: NavSection
  currentPath: string
}>) {
  const isAnyItemActive = section.items.some((item) => currentPath.startsWith(item.to))
  const [open, setOpen] = React.useState(section.defaultOpen ?? isAnyItemActive)

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer group">
        <div className="flex items-center gap-2">
          <section.icon className="size-4 shrink-0" />
          <span>{section.label}</span>
        </div>
        <ChevronDown
          className={cn('size-3.5 transition-transform duration-200', open && 'rotate-180')}
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-0.5 pl-3 pt-0.5">
          {section.items.map((item) => {
            const isActive = currentPath.startsWith(item.to)
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors',
                  isActive
                    ? 'bg-accent text-accent-foreground font-medium'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                )}
              >
                <item.icon className="size-3.5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
