import { type Icon } from '@tabler/icons-react'
import { Link, useLocation } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'

export function NavMain({
  sections,
}: {
  sections: {
    title: string
    items: {
      title: string
      url?: string
      icon?: Icon
      onClick?: () => void
      badge?: React.ReactNode
    }[]
  }[]
}) {
  const { t } = useTranslation()
  const location = useLocation()
  const pathname = location.pathname

  return (
    <>
      {sections.map((section) => (
        <SidebarGroup key={section.title}>
          <SidebarGroupLabel>
            {t(`sidebar.sections.${section.title.toLowerCase()}`, section.title)}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {section.items.map((item) => {
                const isActive = item.url
                  ? item.url === '/dashboard'
                    ? pathname === '/dashboard'
                    : pathname.startsWith(item.url)
                  : false
                return (
                  <SidebarMenuItem key={item.title}>
                    {item.url ? (
                      <SidebarMenuButton
                        render={<Link to={item.url} />}
                        tooltip={item.title}
                        isActive={isActive}
                      >
                        {item.icon && <item.icon />}
                        <span>{item.title}</span>
                        {item.badge && <div className="ml-auto">{item.badge}</div>}
                      </SidebarMenuButton>
                    ) : (
                      <SidebarMenuButton tooltip={item.title} onClick={item.onClick}>
                        {item.icon && <item.icon />}
                        <span>{item.title}</span>
                      </SidebarMenuButton>
                    )}
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  )
}
