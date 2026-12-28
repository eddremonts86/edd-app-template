import React from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { permissionCatalogue } from '@/modules/core/permissions'
import { EDITABLE_ROLES, type EditableRole } from '../api/permissions.fn'
import { usePermissions, useSavePermissions } from '../api/permissions.queries'

const ids = [...permissionCatalogue.keys()]
/** `contact_messages.read` is grouped under `contact_messages`. */
const resources = [...new Set(ids.map((id) => id.split('.')[0]))].map(
  (resource) => [resource, ids.filter((id) => id.startsWith(`${resource}.`))] as const,
)

export function PermissionsPage() {
  const { t, i18n } = useTranslation()
  const { data, error, isLoading } = usePermissions()
  const save = useSavePermissions(t('settings.permissions.saved'))
  // Only what was switched and not yet saved, keyed `role:permission`.
  const [draft, setDraft] = React.useState<Record<string, boolean>>({})

  const resourceName = (resource: string) =>
    t(`settings.permissions.resources.${resource}`, { defaultValue: resource })
  const actionName = (action: string) =>
    t(`settings.permissions.actions.${action}`, { defaultValue: action })
  const roleName = (role: string) =>
    role === 'admin' ? t('users.form.roleAdmin') : t('users.form.roleUser')
  const describe = (id: string) => {
    const [resource, action] = id.split('.')
    return `${resourceName(resource)}: ${actionName(action)}`
  }

  const stored = (role: EditableRole, id: string) => data?.granted[role].includes(id) ?? false

  function toggle(role: EditableRole, id: string, allowed: boolean) {
    setDraft((current) => {
      const next = { ...current, [`${role}:${id}`]: allowed }
      if (allowed === stored(role, id)) delete next[`${role}:${id}`]
      return next
    })
  }

  function handleSave() {
    const changes = Object.entries(draft).map(([key, allowed]) => {
      const [role, permission] = key.split(':')
      return { role: role as EditableRole, permission, allowed }
    })
    save.mutate(changes, { onSuccess: () => setDraft({}) })
  }

  if (isLoading) return <Spinner className="m-6" />
  if (error) return <p className="text-destructive text-sm">{error.message}</p>

  const pending = Object.keys(draft).length

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">{t('settings.permissions.title')}</h2>
        <p className="text-muted-foreground mt-1 text-sm">{t('settings.permissions.subtitle')}</p>
      </div>

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('settings.permissions.permission')}</TableHead>
                {EDITABLE_ROLES.map((role) => (
                  <TableHead key={role} className="w-28 text-center">
                    {roleName(role)}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            {resources.map(([resource, permissions]) => (
              <TableBody key={resource}>
                <TableRow className="hover:bg-transparent">
                  <TableHead colSpan={3} scope="colgroup" className="pt-4">
                    {resourceName(resource)}
                  </TableHead>
                </TableRow>
                {permissions.map((id) => (
                  <TableRow key={id}>
                    <TableCell className="pl-6">{actionName(id.split('.')[1])}</TableCell>
                    {EDITABLE_ROLES.map((role) => (
                      <TableCell key={role} className="text-center">
                        <Switch
                          aria-label={`${describe(id)}, ${roleName(role)}`}
                          checked={draft[`${role}:${id}`] ?? stored(role, id)}
                          onCheckedChange={(allowed) => toggle(role, id, allowed)}
                          disabled={save.isPending}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            ))}
          </Table>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => setDraft({})} disabled={!pending}>
          {t('common.cancel')}
        </Button>
        <Button onClick={handleSave} disabled={!pending || save.isPending}>
          {t('settings.actions.save')}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('settings.permissions.history')}</CardTitle>
          <CardDescription>{t('settings.permissions.historyDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          {data?.changes.length ? (
            <ul className="space-y-2 text-sm">
              {data.changes.map((change) => (
                <li key={change.id} className="flex flex-col">
                  <span>
                    {describe(change.permissionId)} · {roleName(change.role)} ·{' '}
                    {change.allowed ? t('settings.permissions.on') : t('settings.permissions.off')}
                  </span>
                  <span className="text-muted-foreground">
                    {change.changedBy} · {new Date(change.changedAt).toLocaleString(i18n.language)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">{t('settings.permissions.noChanges')}</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
