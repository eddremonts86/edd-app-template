import { IconChevronRight, IconPlus } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/shared/ui/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAccess, useRoleLabel } from '../../api/access.queries'
import { isBuiltInRole } from '../../model/permissions'
import { AccessHistory } from './AccessHistory'
import { CreateRole } from './CreateRole'
import { PeoplePicker } from './PeoplePicker'
import { PersonAccess } from './PersonAccess'
import { RoleEditor } from './RoleEditor'
import { ACTIONS, countActions } from './permission-names'

const TABS = ['roles', 'people', 'history'] as const

/** Who can do what: roles, the exceptions of each person, and what was changed. */
export function AccessPage() {
  const { t } = useTranslation()
  const label = useRoleLabel()
  const { data, isLoading } = useAccess()
  const [editing, setEditing] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [person, setPerson] = useState<{ id: string; proposedRole?: string } | null>(null)

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader title={t('settings.permissions.title')} description={t('access.subtitle')} />
        {isLoading ? <Spinner /> : <p role="alert">{t('access.errors.unknown')}</p>}
      </div>
    )
  }

  const role = data.roles.find(({ key }) => key === editing)

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('settings.permissions.title')}
        description={t('access.subtitle')}
        actions={
          !role && (
            <Button onClick={() => setCreating(true)}>
              <IconPlus aria-hidden /> {t('access.createRole')}
            </Button>
          )
        }
      />
      {role ? (
        <RoleEditor
          key={role.key}
          role={role}
          roles={data.roles}
          onClose={() => setEditing(null)}
          onPerson={(id, proposedRole) => setPerson({ id, proposedRole })}
        />
      ) : (
        <Tabs defaultValue="roles" className="gap-6">
          <TabsList variant="line" className="w-full justify-start border-b">
            {TABS.map((tab) => (
              <TabsTrigger key={tab} value={tab} className="flex-none">
                {t(`access.tabs.${tab}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="roles">
            <ul className="divide-y rounded-lg border">
              {data.roles.map((option) => (
                <li key={option.key}>
                  <button
                    type="button"
                    onClick={() => setEditing(option.key)}
                    className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 p-4 text-left text-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <span className="min-w-48 flex-1">
                      <span className="flex items-center gap-2 font-medium">
                        {label(option)}
                        {!isBuiltInRole(option.key) && (
                          <Badge variant="secondary">{t('access.yours')}</Badge>
                        )}
                      </span>
                      <span className="block text-xs opacity-75">
                        {isBuiltInRole(option.key)
                          ? t(`access.builtIn.${option.key}.description`)
                          : option.description}
                      </span>
                    </span>
                    <span className="text-xs">
                      {t('access.permissionsOf', {
                        count: countActions(option.permissions),
                        total: ACTIONS.length,
                      })}
                    </span>
                    <span className="text-xs">{t('access.people', { count: option.people })}</span>
                    <IconChevronRight className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </TabsContent>
          <TabsContent value="people">
            <PeoplePicker idle={data.exceptions} onPick={(id) => setPerson({ id })} />
          </TabsContent>
          <TabsContent value="history">
            <AccessHistory changes={data.changes} />
          </TabsContent>
        </Tabs>
      )}

      <Sheet open={creating} onOpenChange={setCreating}>
        <SheetContent className="w-full sm:max-w-lg">
          <CreateRole
            roles={data.roles}
            onCreated={(key) => {
              setCreating(false)
              setEditing(key)
            }}
          />
        </SheetContent>
      </Sheet>

      <Sheet open={person !== null} onOpenChange={(open) => !open && setPerson(null)}>
        <SheetContent className="w-full sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{t('access.personTitle')}</SheetTitle>
            <SheetDescription>{t('access.personDesc')}</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            {person && <PersonAccess id={person.id} proposedRole={person.proposedRole} />}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
