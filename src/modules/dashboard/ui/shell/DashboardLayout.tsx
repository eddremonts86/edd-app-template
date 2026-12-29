import { Outlet, useLocation } from '@tanstack/react-router'
import { Home } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { getDashboardPageTitle } from '@/modules'
import { canOpenPage } from '@/modules/core/navigation'
import { AiSearchProvider, useAiSearch } from '@/modules/ai'
import { useCurrentUser, UserProvider } from '@/modules/users'
import { NoAccess } from '@/shared/ui/NoAccess'
import { Spinner } from '@/components/ui/spinner'
import { useAppAuth } from '@/shared/lib/auth/app-auth'
import { isClientAuthBypassEnabled } from '@/shared/lib/auth/bypass'
import { cn } from '@/shared/lib/utils'
import { AppSidebar } from '../navigation/AppSidebar'
import { NotificationBell } from './NotificationBell'
import { buttonVariants } from '@/components/ui/button-variants'

export function DashboardLayout() {
  const auth = useAppAuth()
  const { pathname } = useLocation()
  const { t } = useTranslation()
  const isAuthBypassEnabled = isClientAuthBypassEnabled()

  // The area only: the page's own header names the page.
  const segments = pathname.split('/').filter(Boolean)
  const pageTitle = getDashboardPageTitle(`/${segments.slice(0, 2).join('/')}`, t)

  if (!isAuthBypassEnabled && !auth.isLoaded) {
    return (
      <div className="flex h-dvh items-center justify-center">
        <p>{t('common.loading', 'Loading...')}</p>
      </div>
    )
  }

  return (
    <UserProvider>
      <AiSearchProvider>
        <SidebarProvider>
          <AppSidebar />
          <DashboardContent>
            <BreadcrumbList>
              <BreadcrumbItem className="hidden md:block">
                <BreadcrumbLink href="/dashboard">{t('sidebar.main.dashboard')}</BreadcrumbLink>
              </BreadcrumbItem>
              {segments.length > 1 && (
                <>
                  <BreadcrumbSeparator className="hidden md:block" />
                  <BreadcrumbItem>
                    <BreadcrumbPage>{pageTitle}</BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              )}
            </BreadcrumbList>
          </DashboardContent>
        </SidebarProvider>
      </AiSearchProvider>
    </UserProvider>
  )
}

function PageOutlet() {
  const { pathname } = useLocation()
  const { roleKey, can, isLoading } = useCurrentUser()

  if (canOpenPage(pathname, { roleKey, can })) return <Outlet />
  return isLoading ? <Spinner className="m-6" /> : <NoAccess />
}

function DashboardContent({ children }: { children: React.ReactNode }) {
  const { isPinned, isOpen } = useAiSearch()
  const { t } = useTranslation()

  return (
    <SidebarInset data-testid="dashboard-shell" className="flex flex-col h-dvh overflow-hidden">
      <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b pr-4 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
        <div className="flex items-center gap-2 px-4">
          <SidebarTrigger className="-ml-1 size-11 md:size-7" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <Breadcrumb>{children}</Breadcrumb>
        </div>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger
                render={
                  <a
                    href="/"
                    className={cn(
                      buttonVariants({ variant: 'ghost', size: 'icon' }),
                      'size-11 md:size-9',
                    )}
                  />
                }
              >
                <Home className="h-5 w-5" />
                <span className="sr-only">{t('common.backToHome')}</span>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t('common.backToHome')}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </header>
      <div
        className={cn(
          'flex-1 flex flex-col min-h-0 overflow-y-auto p-4 md:p-6 transition-all duration-300 ease-in-out',
          isPinned && isOpen && 'mr-140',
        )}
      >
        <PageOutlet />
      </div>
    </SidebarInset>
  )
}
