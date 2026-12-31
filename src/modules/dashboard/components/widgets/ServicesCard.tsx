import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card'
import { useCurrentUser } from '@/modules/users'
import type { ServiceHealth } from '../../model/system'
import { StatusDot } from './StatusDot'

/** Where to put it right, and what it takes to get in. */
const FIX = {
  ai: { to: '/dashboard/settings/ia_config', permission: 'ai_settings.read' },
  migrations: { to: '/dashboard/settings/database', permission: 'database.read' },
} as const

export function ServicesCard({ services }: Readonly<{ services: ServiceHealth[] }>) {
  const { t } = useTranslation()
  const { can } = useCurrentUser()

  const detail = ({ kind, state, latencyMs, pending }: ServiceHealth) => {
    if (kind === 'migrations') {
      if (!pending) return t('dashboard.system.services.migrationsUnknown')
      if (pending.length === 0) return t('dashboard.system.services.migrationsDone')
      return `${t('dashboard.system.services.migrationsPending', { count: pending.length })}: ${pending.join(', ')}`
    }
    if (state === 'ok') return t('dashboard.system.services.answers', { ms: latencyMs })
    if (state === 'off') return t('dashboard.system.services.notUsed')
    return t(
      kind === 'search'
        ? 'dashboard.system.services.searchDown'
        : 'dashboard.system.services.noAnswer',
    )
  }

  return (
    <Card data-card className="p-6">
      <h2 className="font-semibold">{t('dashboard.system.services.title')}</h2>
      <ul className="mt-2 divide-y">
        {services.map((service) => {
          const fix =
            service.kind === 'ai' || service.kind === 'migrations' ? FIX[service.kind] : undefined
          const failing = service.state === 'error' || service.state === 'warning'
          return (
            <li key={`${service.kind}:${service.name ?? ''}`} className="flex gap-3 py-3 text-sm">
              <StatusDot
                state={service.state}
                label={t(`dashboard.system.services.states.${service.state}`)}
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {t(`dashboard.system.services.kinds.${service.kind}`)}
                  {service.name ? `: ${service.name}` : null}
                </p>
                <p className="break-words text-muted-foreground">{detail(service)}</p>
              </div>
              {failing && fix && can(fix.permission) ? (
                <Link to={fix.to} className="shrink-0 font-medium underline underline-offset-4">
                  {t('dashboard.system.services.open')}
                </Link>
              ) : null}
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
