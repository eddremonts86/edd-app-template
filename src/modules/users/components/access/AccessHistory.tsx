import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { type AccessOverview, useRoleLabel } from '../../api/access.queries'
import { usePermissionNames } from './permission-names'

type Change = AccessOverview['changes'][number]

export function AccessHistory({ changes }: Readonly<{ changes: Change[] }>) {
  const { t, i18n } = useTranslation()
  const names = usePermissionNames()
  const label = useRoleLabel()
  // What was stored is a name as it was, or the key of a built-in role.
  const roleName = (stored: string | null) => label({ key: stored ?? '', name: stored })

  const describe = (change: Change) => {
    const role = roleName(change.roleName ?? change.role)
    if (change.action !== 'permission') {
      return t(`access.event.${change.action}`, {
        role,
        name: change.userName,
        previous: roleName(change.previousRole),
      })
    }
    return `${change.userName ?? role} · ${names.full(change.permissionId ?? '')}`
  }

  if (changes.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('settings.permissions.noChanges')}</p>
  }
  return (
    <ul className="divide-y rounded-lg border">
      {changes.map((change) => (
        <li key={change.id} className="flex items-center justify-between gap-3 p-3 text-sm">
          <div className="min-w-0">
            <p className="font-medium wrap-break-word">{describe(change)}</p>
            <p className="text-xs text-muted-foreground wrap-break-word">
              {change.changedBy} · {new Date(change.changedAt).toLocaleString(i18n.language)}
            </p>
          </div>
          {change.action === 'permission' &&
            (change.allowed === null ? (
              <Badge variant="secondary">{t('access.byRole')}</Badge>
            ) : (
              <Badge variant={change.allowed ? 'success' : 'destructive'}>
                {t(change.allowed ? 'access.added' : 'access.removed')}
              </Badge>
            ))}
        </li>
      ))}
    </ul>
  )
}
