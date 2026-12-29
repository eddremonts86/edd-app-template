import { type FormEvent, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { type RoleAccess, useCreateRole, useRoleLabel } from '../../api/access.queries'
import { countActions } from './permission-names'

export function CreateRole({
  roles,
  onCreated,
}: Readonly<{ roles: RoleAccess[]; onCreated: (key: string) => void }>) {
  const { t } = useTranslation()
  const label = useRoleLabel()
  const create = useCreateRole()
  const id = useId()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [from, setFrom] = useState<string[]>(['user'])

  // Copying super admin would grant everything without saying so.
  const sources = roles.filter((role) => role.key !== 'super_admin')
  const total = countActions(
    sources.filter((role) => from.includes(role.key)).flatMap((role) => role.permissions),
  )

  const submit = (event: FormEvent) => {
    event.preventDefault()
    create.mutate({ name, description, from }, { onSuccess: ({ key }) => onCreated(key) })
  }

  return (
    <form onSubmit={submit} className="flex h-full min-h-0 flex-col">
      <SheetHeader>
        <SheetTitle>{t('access.createRole')}</SheetTitle>
        <SheetDescription>{t('access.createRoleDesc')}</SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-4">
        <div className="space-y-2">
          <Label htmlFor={`${id}-name`}>{t('access.name')}</Label>
          <Input
            id={`${id}-name`}
            value={name}
            maxLength={40}
            required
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
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">{t('access.basedOn')}</legend>
          <p className="text-xs text-muted-foreground">{t('access.basedOnDesc')}</p>
          <div className="divide-y rounded-lg border">
            {sources.map((role) => (
              <Label key={role.key} className="flex cursor-pointer items-center gap-3 p-3">
                <Checkbox
                  checked={from.includes(role.key)}
                  onCheckedChange={(checked) =>
                    setFrom((current) =>
                      checked ? [...current, role.key] : current.filter((key) => key !== role.key),
                    )
                  }
                />
                <span className="min-w-0 flex-1 truncate">{label(role)}</span>
                <span className="font-normal text-muted-foreground">
                  {t('access.permissions', { count: countActions(role.permissions) })}
                </span>
              </Label>
            ))}
          </div>
          <p role="status" className="text-sm font-medium">
            {t('access.startsWith', { count: total })}
          </p>
        </fieldset>
      </div>
      <div className="border-t p-4">
        <Button type="submit" className="w-full" disabled={!name.trim() || create.isPending}>
          {t('access.createAndChoose')}
        </Button>
      </div>
    </form>
  )
}
