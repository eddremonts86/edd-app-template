import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Spinner } from '@/components/ui/spinner'
import {
  type RoleAccess,
  useAccess,
  usePersonAccess,
  useRoleLabel,
  useSavePersonAccess,
} from '../../api/access.queries'
import type { getPersonAccessFn } from '../../api/access.fn'
import { PermissionList, SaveBar } from './PermissionList'
import { countActions, usePermissionNames } from './permission-names'

type Person = Awaited<ReturnType<typeof getPersonAccessFn>>
type Exceptions = Record<string, boolean>
const FILTERS = ['all', 'allowed', 'exceptions'] as const

/** One person's role, and what they may or may not do besides. For super admins only. */
export function PersonAccess({
  id,
  proposedRole,
}: Readonly<{ id: string; proposedRole?: string }>) {
  const { t } = useTranslation()
  const person = usePersonAccess(id)
  const access = useAccess()
  // Proposed once: after saving, what is stored counts.
  const [proposed, setProposed] = useState(proposedRole)

  if (person.isLoading || access.isLoading) return <Spinner className="m-6" />
  if (!person.data || !access.data) return <p role="alert">{t('access.errors.unknown')}</p>
  return (
    <PersonForm
      // Starts over from what is stored once it changes.
      key={JSON.stringify([person.data.roleKey, person.data.exceptions])}
      person={person.data}
      roles={access.data.roles}
      proposedRole={proposed}
      onSave={() => setProposed(undefined)}
    />
  )
}

function PersonForm({
  person,
  roles,
  proposedRole,
  onSave,
}: Readonly<{
  person: Person
  roles: RoleAccess[]
  proposedRole?: string
  onSave: () => void
}>) {
  const { t } = useTranslation()
  const label = useRoleLabel()
  const names = usePermissionNames()
  const save = useSavePersonAccess()
  const roleId = useId()
  const hadExceptions = Object.keys(person.exceptions).length > 0

  const [roleKey, setRoleKey] = useState(
    hadExceptions ? person.roleKey : (proposedRole ?? person.roleKey),
  )
  const [exceptions, setExceptions] = useState<Exceptions>(person.exceptions)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all')
  // A new role waits here while the person has exceptions to decide about.
  const [nextRole, setNextRole] = useState<string | null>(
    hadExceptions && proposedRole && proposedRole !== person.roleKey ? proposedRole : null,
  )
  const [keep, setKeep] = useState('clean')

  const role = roles.find(({ key }) => key === roleKey)
  const fromRole = (permission: string) => role?.permissions.includes(permission) ?? false
  const allowed = (permission: string) => exceptions[permission] ?? fromRole(permission)
  const own = Object.keys(exceptions)

  const same =
    roleKey === person.roleKey &&
    own.length === Object.keys(person.exceptions).length &&
    own.every((permission) => exceptions[permission] === person.exceptions[permission])

  const backToRole = (permission: string) =>
    setExceptions(({ [permission]: _dropped, ...rest }) => rest)
  const mark = (permission: string) =>
    permission in exceptions && (
      <Badge variant={exceptions[permission] ? 'success' : 'destructive'}>
        {t(exceptions[permission] ? 'access.added' : 'access.removed')}
      </Badge>
    )
  const nameOf = (key: string | null) =>
    label(roles.find((option) => option.key === key) ?? { key: key ?? '' })

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{person.name}</p>
          <p className="truncate text-sm text-muted-foreground">{person.email}</p>
        </div>
        {own.length > 0 && <Badge>{t('access.exceptions', { count: own.length })}</Badge>}
      </div>

      <div className="space-y-2">
        <Label htmlFor={roleId}>{t('access.role')}</Label>
        <NativeSelect
          id={roleId}
          value={roleKey}
          disabled={save.isPending}
          onChange={(event) => {
            if (own.length === 0) return setRoleKey(event.target.value)
            setKeep('clean')
            setNextRole(event.target.value)
          }}
        >
          {!role && <NativeSelectOption value={roleKey}>{roleKey}</NativeSelectOption>}
          {roles.map((option) => (
            <NativeSelectOption key={option.key} value={option.key}>
              {`${label(option)} (${countActions(option.permissions)})`}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <p className="text-xs text-muted-foreground">{t('access.roleHelp')}</p>
      </div>

      {roleKey === 'super_admin' ? (
        <p className="text-sm">{t('access.builtIn.super_admin.description')}</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('access.show')}>
            {FILTERS.map((option) => (
              <Button
                key={option}
                size="sm"
                variant={filter === option ? 'default' : 'outline'}
                aria-pressed={filter === option}
                onClick={() => setFilter(option)}
              >
                {t(`access.filter.${option}`)}
              </Button>
            ))}
          </div>
          <PermissionList
            allowed={allowed}
            disabled={save.isPending}
            only={
              filter === 'all'
                ? undefined
                : filter === 'allowed'
                  ? allowed
                  : (permission) => permission in exceptions
            }
            mark={mark}
            note={(permission) =>
              permission in exceptions ? (
                <>
                  {t(fromRole(permission) ? 'access.roleAllows' : 'access.roleDenies')}{' '}
                  <button
                    type="button"
                    className="rounded-sm underline underline-offset-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    aria-label={t('access.backToRoleNamed', { permission: names.full(permission) })}
                    onClick={() => backToRole(permission)}
                  >
                    {t('access.backToRole')}
                  </button>
                </>
              ) : (
                t('access.byRole')
              )
            }
            onChange={(permission, next) =>
              next === fromRole(permission)
                ? backToRole(permission)
                : setExceptions((current) => ({ ...current, [permission]: next }))
            }
          />
        </>
      )}

      {!same && (
        <SaveBar
          message={t('access.onlyFor', { name: person.name })}
          pending={save.isPending}
          discard={t('access.discard')}
          save={t('common.save')}
          onDiscard={() => {
            setRoleKey(person.roleKey)
            setExceptions(person.exceptions)
          }}
          onSave={() => {
            onSave()
            save.mutate({ id: person.id, roleKey, exceptions })
          }}
        />
      )}

      <AlertDialog open={nextRole !== null} onOpenChange={(open) => !open && setNextRole(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('access.changeRoleTitle', { name: person.name, role: nameOf(nextRole) })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('access.changeRoleBody', { count: own.length })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="max-h-40 space-y-2 overflow-y-auto text-sm">
            {own.map((permission) => (
              <li key={permission} className="flex items-center justify-between gap-3">
                {names.full(permission)} {mark(permission)}
              </li>
            ))}
          </ul>
          {nextRole !== 'super_admin' && (
            <RadioGroup value={keep} onValueChange={(value) => setKeep(value as string)}>
              {['clean', 'keep'].map((option) => (
                <Label
                  key={option}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-data-checked:border-primary"
                >
                  <RadioGroupItem value={option} />
                  <span className="space-y-1">
                    <span className="block">{t(`access.choice.${option}`)}</span>
                    <span className="block text-xs font-normal text-muted-foreground">
                      {t(`access.choiceDesc.${option}`, { role: nameOf(nextRole) })}
                    </span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!nextRole) return
                setRoleKey(nextRole)
                if (keep === 'clean' || nextRole === 'super_admin') setExceptions({})
                setNextRole(null)
              }}
            >
              {t('access.continue')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
