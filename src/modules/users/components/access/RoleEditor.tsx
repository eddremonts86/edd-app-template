import { IconArrowLeft, IconTrash, IconUserPlus } from '@tabler/icons-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/shared/ui/PageHeader'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import {
  type RoleAccess,
  useDeleteRole,
  usePeople,
  useRoleLabel,
  useSaveRole,
} from '../../api/access.queries'
import { isBuiltInRole } from '../../model/permissions'
import { PeoplePicker, PersonList } from './PeoplePicker'
import { PermissionList, SaveBar } from './PermissionList'
import { ACTIONS, countActions } from './permission-names'

export function RoleEditor({
  role,
  roles,
  onClose,
  onPerson,
}: Readonly<{
  role: RoleAccess
  roles: RoleAccess[]
  onClose: () => void
  /** Opens a person; with a role, already proposing it. */
  onPerson: (id: string, proposedRole?: string) => void
}>) {
  const { t } = useTranslation()
  const label = useRoleLabel()
  const save = useSaveRole()
  const remove = useDeleteRole()
  const people = usePeople({ roleKey: role.key })
  const id = useId()

  const custom = !isBuiltInRole(role.key)
  const locked = role.key === 'super_admin'
  // Only what was changed and not yet saved.
  const [draft, setDraft] = useState<Record<string, boolean>>({})
  const [name, setName] = useState(role.name ?? '')
  const [description, setDescription] = useState(role.description)
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [moveTo, setMoveTo] = useState('user')

  const stored = (permission: string) => role.permissions.includes(permission)
  const allowed = (permission: string) => draft[permission] ?? stored(permission)
  const renamed = custom && (name !== role.name || description !== role.description)
  const changes = Object.keys(draft).length + Number(renamed)

  const reset = () => {
    setDraft({})
    setName(role.name ?? '')
    setDescription(role.description)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" onClick={onClose}>
          <IconArrowLeft aria-hidden /> {t('access.tabs.roles')}
        </Button>
        {custom && (
          <Button variant="ghost" onClick={() => setDeleting(true)}>
            <IconTrash aria-hidden /> {t('access.deleteRole')}
          </Button>
        )}
      </div>

      <PageHeader
        section
        title={label(role)}
        description={!custom && t(`access.builtIn.${role.key}.description`)}
        actions={
          <p className="text-sm text-muted-foreground">
            {t('access.permissionsOf', {
              count: ACTIONS.filter(allowed).length,
              total: ACTIONS.length,
            })}
          </p>
        }
      />

      {custom && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`${id}-name`}>{t('access.name')}</Label>
            <Input
              id={`${id}-name`}
              value={name}
              maxLength={40}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-description`}>{t('access.description')}</Label>
            <Input
              id={`${id}-description`}
              value={description}
              maxLength={120}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
        </div>
      )}

      {!locked && (
        <PermissionList
          allowed={allowed}
          disabled={save.isPending}
          onChange={(permission, next) =>
            setDraft((current) => {
              const all = { ...current, [permission]: next }
              if (next === stored(permission)) delete all[permission]
              return all
            })
          }
        />
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold">
            {t('access.peopleWithRole', { count: role.people })}
          </h3>
          <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
            <IconUserPlus aria-hidden /> {t('access.addPerson')}
          </Button>
        </div>
        {Boolean(people.data?.length) && (
          <PersonList people={people.data ?? []} onPick={(person) => onPerson(person)} />
        )}
        {role.people > (people.data?.length ?? 0) && Boolean(people.data?.length) && (
          <p className="text-xs text-muted-foreground">{t('access.firstOnly')}</p>
        )}
      </section>

      {changes > 0 && (
        <SaveBar
          message={`${t('access.changes', { count: changes })} ${t('access.affects', { count: role.people })}`}
          pending={save.isPending}
          canSave={!custom || Boolean(name.trim())}
          discard={t('access.discard')}
          save={t('common.save')}
          onDiscard={reset}
          onSave={() =>
            save.mutate(
              {
                key: role.key,
                ...(renamed ? { name, description } : {}),
                changes: Object.entries(draft).map(([permission, next]) => ({
                  permission,
                  allowed: next,
                })),
              },
              { onSuccess: () => setDraft({}) },
            )
          }
        />
      )}

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('access.addPersonTo', { role: label(role) })}</DialogTitle>
            <DialogDescription>{t('access.addPersonDesc')}</DialogDescription>
          </DialogHeader>
          <div className="max-h-96 overflow-y-auto p-1">
            <PeoplePicker
              onPick={(person) => {
                setAdding(false)
                onPerson(person, role.key)
              }}
            />
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('access.deleteTitle', { role: label(role) })}</AlertDialogTitle>
            <AlertDialogDescription>
              {role.people > 0
                ? t('access.deleteBody', { count: role.people })
                : t('access.deleteEmpty')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {role.people > 0 && (
            <div className="space-y-2">
              <Label htmlFor={`${id}-move`}>{t('access.moveTo')}</Label>
              <NativeSelect
                id={`${id}-move`}
                value={moveTo}
                onChange={(event) => setMoveTo(event.target.value)}
              >
                {roles
                  .filter(({ key }) => key !== role.key && key !== 'super_admin')
                  .map((option) => (
                    <NativeSelectOption key={option.key} value={option.key}>
                      {`${label(option)} (${countActions(option.permissions)})`}
                    </NativeSelectOption>
                  ))}
              </NativeSelect>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                setDeleting(false)
                remove.mutate({ key: role.key, moveTo }, { onSuccess: onClose })
              }}
            >
              {t('access.deleteRole')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
