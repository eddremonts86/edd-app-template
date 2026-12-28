'use client'

import { Link } from '@tanstack/react-router'
import { LazyMotion, domAnimation, m } from 'framer-motion'
import { Rocket, Menu } from 'lucide-react'
import { memo, useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Separator,
} from '@/components/ui'
import { useAppAuth } from '@/shared/lib/auth/app-auth'
import { TOPBAR_HEIGHT } from './constants'
import { getDashboardItem, getNavItems } from './nav-config'
import { NavLink } from './NavLink'
import type { NavItem } from './types'
import { buttonVariants } from '@/components/ui/button-variants'
import { cn } from '@/shared/lib/utils'

export const Topbar = memo(function Topbar() {
  const { t } = useTranslation()
  const auth = useAppAuth()
  const [isOpen, setIsOpen] = useState(false)

  const handleScroll = useCallback((e: React.MouseEvent<HTMLElement>, id: string) => {
    setIsOpen(false)
    const element = document.getElementById(id)
    if (element) {
      e.preventDefault()
      const elementPosition = element.getBoundingClientRect().top
      const offsetPosition = elementPosition + window.pageYOffset - TOPBAR_HEIGHT

      window.scrollTo({
        top: id === 'home' ? 0 : offsetPosition,
        behavior: 'smooth',
      })
    }
  }, [])

  const navItems = useMemo<NavItem[]>(() => getNavItems(t), [t])

  const dashboardItem = useMemo<NavItem>(() => getDashboardItem(), [])

  return (
    <LazyMotion features={domAnimation}>
      <header className="fixed left-0 right-0 top-0 z-50 border-b border-border/50 bg-background/70 shadow-sm backdrop-blur-sm">
        <div className="container mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="flex items-center gap-2"
              onClick={(e) => handleScroll(e, 'home')}
            >
              <m.div
                whileHover={{ rotate: 20, scale: 1.1 }}
                className="p-1.5 rounded-lg bg-primary/15 text-primary"
              >
                <Rocket className="w-6 h-6" />
              </m.div>
              <span className="text-xl font-bold tracking-tight text-primary">
                {t('app.brand')}
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-5">
              {navItems.map((item) => (
                <NavLink key={item.id} item={item} onClick={handleScroll} />
              ))}
              {auth.isAuthenticated && <NavLink item={dashboardItem} onClick={handleScroll} />}
            </nav>

            <div className="md:hidden">
              <Sheet open={isOpen} onOpenChange={setIsOpen}>
                <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden" />}>
                  <Menu className="h-6 w-6" />
                  <span className="sr-only">{t('common.openMenu')}</span>
                </SheetTrigger>
                <SheetContent side="left" className="flex w-75 flex-col px-0 sm:w-100">
                  <div className="flex flex-col h-full">
                    <SheetHeader className="px-6 py-6">
                      <SheetTitle className="flex items-center gap-2">
                        <Rocket className="w-6 h-6 text-primary" />
                        <span>{t('app.brand')}</span>
                      </SheetTitle>
                    </SheetHeader>
                    <Separator />
                    <div className="flex flex-col gap-2 p-4 flex-1 overflow-y-auto">
                      {navItems.map((item) => (
                        <NavLink
                          key={item.id}
                          item={item}
                          onClick={handleScroll}
                          className="text-lg w-full justify-start px-4 py-3 h-auto hover:bg-secondary rounded-lg transition-colors"
                        />
                      ))}
                      {auth.isAuthenticated && (
                        <NavLink
                          item={dashboardItem}
                          onClick={handleScroll}
                          className="text-lg w-full justify-start px-4 py-3 h-auto hover:bg-secondary rounded-lg transition-colors"
                        />
                      )}
                    </div>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {!auth.isAuthenticated && (
              <Link
                to="/auth"
                data-testid="topbar-auth-link"
                className={buttonVariants({ variant: 'ghost', size: 'sm' })}
              >
                {t('nav.signIn', 'Sign in')}
              </Link>
            )}
            {auth.isAuthenticated && auth.user && (
              <div className="flex items-center gap-2">
                <Link
                  to="/dashboard"
                  className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-3 px-2')}
                >
                  <Avatar className="h-8 w-8 border border-border/60">
                    <AvatarImage src={auth.user.image ?? undefined} alt={auth.user.name} />
                    <AvatarFallback>{auth.user.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline max-w-32 truncate">{auth.user.name}</span>
                </Link>
                {auth.canSignOut ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-2"
                    onClick={() => void auth.signOut()}
                  >
                    {t('nav.signOut', 'Sign out')}
                  </Button>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </header>
    </LazyMotion>
  )
})
