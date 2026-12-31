'use client'

import { Link } from '@tanstack/react-router'
import { m } from 'framer-motion'
import { LogIn, ArrowUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge, Button } from '@/components/ui'
import { StarterUpdatesSignup } from '@/modules/updates'
import { useAppAuth } from '@/shared/lib/auth/app-auth'
import { AppLogo } from '@/shared/ui/brand/AppLogo'
import { FooterColumn } from './FooterColumn'
import { SocialLinks } from './SocialLinks'

export function FooterBlock() {
  const { t } = useTranslation()
  const auth = useAppAuth()
  const essenceRoutes = [
    '/starter/architecture',
    '/starter/module-map',
    '/starter/design-tokens',
    '/starter/conventions',
  ]
  const companyRoutes = [
    '/product/roadmap',
    '/product/changelog',
    '/product/integrations',
    '/product/release-notes',
  ]
  const communityRoutes = [
    '/support/documentation',
    '/support/guides',
    '/support/examples',
    '/support/faq',
  ]
  const legalRoutes = ['/legal/privacy', '/legal/terms', '/legal/cookies', '/legal/licenses']

  const getItems = (labels: string[] | undefined, routes: string[]) => {
    const list = Array.isArray(labels) ? labels : []
    return list.map((label, idx) => ({ label, to: routes[idx] || '#' }))
  }

  const footerLinks = [
    {
      title: t('home.footer.links.essence.title'),
      items: getItems(
        t('home.footer.links.essence.items', { returnObjects: true }) as string[],
        essenceRoutes,
      ),
    },
    {
      title: t('home.footer.links.company.title'),
      items: getItems(
        t('home.footer.links.company.items', { returnObjects: true }) as string[],
        companyRoutes,
      ),
    },
    {
      title: t('home.footer.links.community.title'),
      items: getItems(
        t('home.footer.links.community.items', { returnObjects: true }) as string[],
        communityRoutes,
      ),
    },
    {
      title: t('home.footer.links.legal.title'),
      items: getItems(
        t('home.footer.links.legal.items', { returnObjects: true }) as string[],
        legalRoutes,
      ),
    },
  ]

  return (
    <footer className="relative w-full overflow-hidden border-t border-border bg-card/90 backdrop-blur-xl">
      <div className="container mx-auto px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-6">
          <m.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-2"
          >
            <div className="mb-4 inline-flex items-center gap-3">
              <Link to="/" className="flex items-center gap-2 text-foreground">
                <AppLogo className="size-7" />
                <span className="text-xl font-bold tracking-tight text-primary">
                  {t('home.footer.brand')}
                </span>
              </Link>
              <Badge variant="outline" className="text-xs text-muted-foreground">
                {t('home.footer.since')}
              </Badge>
            </div>
            <p className="mb-4 max-w-md text-sm text-muted-foreground">
              {t('home.footer.description')}
            </p>

            <div className="mb-4">
              <p className="mb-2 text-sm font-medium text-foreground">
                {t('home.footer.subscribe.title')}
              </p>
              <StarterUpdatesSignup />
              {!auth.isAuthenticated && (
                <div className="mt-4">
                  <Link
                    to="/auth"
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors font-medium"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    {t('nav.signIn', 'Sign In')}
                  </Link>
                </div>
              )}
            </div>
          </m.div>

          {footerLinks.map((section) => (
            <FooterColumn key={section.title} title={section.title} items={section.items} />
          ))}
        </div>

        <div className="mt-16 flex flex-col items-center justify-between border-t border-border/40 pt-8 sm:flex-row gap-4">
          <p className="text-sm text-muted-foreground">
            {/* oxlint-disable-next-line react/purity -- copyright year */}
            {t('home.footer.copyright', { year: new Date().getFullYear() })}
          </p>
          <div className="flex items-center gap-6">
            <SocialLinks />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="text-xs text-muted-foreground hover:text-foreground gap-1.5 h-8 px-2"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              {t('home.footer.backToTop', 'Back to top')}
            </Button>
          </div>
        </div>
      </div>
    </footer>
  )
}
