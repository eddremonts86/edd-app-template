import { IconChevronRight } from '@tabler/icons-react'
import { useDeferredValue, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { usePeople, useRoleLabel, useRoles } from '../../api/access.queries'

interface Person {
  id: string
  name: string
  email: string
  roleKey?: string
  exceptions?: number
}

export function PersonList({
  people,
  onPick,
}: Readonly<{ people: Person[]; onPick: (id: string) => void }>) {
  const { t } = useTranslation()
  const label = useRoleLabel()
  const { data: roles } = useRoles()

  return (
    <ul className="divide-y rounded-lg border">
      {people.map((person) => {
        const key = person.roleKey ?? 'user'
        return (
          <li key={person.id}>
            <button
              type="button"
              onClick={() => onPick(person.id)}
              className="flex w-full items-center gap-3 p-3 text-left text-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{person.name}</span>
                <span className="block truncate text-xs opacity-75">{person.email}</span>
              </span>
              {person.exceptions ? (
                <Badge>{t('access.exceptions', { count: person.exceptions })}</Badge>
              ) : null}
              <span className="max-w-32 truncate text-xs">
                {label(roles?.find((role) => role.key === key) ?? { key })}
              </span>
              <IconChevronRight className="size-4 shrink-0" aria-hidden />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Finds anyone by name or address. `idle` is shown while nothing is typed. */
export function PeoplePicker({
  idle,
  onPick,
}: Readonly<{ idle?: Person[]; onPick: (id: string) => void }>) {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const term = useDeferredValue(search.trim())
  const { data, isLoading } = usePeople({ search: term || undefined })
  const people = !term && idle?.length ? idle : (data ?? [])

  return (
    <div className="space-y-3">
      <Input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={t('access.searchPerson')}
        aria-label={t('access.searchPerson')}
      />
      {!term && Boolean(idle?.length) && (
        <h3 className="text-sm font-medium">{t('access.withExceptions')}</h3>
      )}
      {people.length > 0 ? (
        <PersonList people={people} onPick={onPick} />
      ) : (
        <p className="text-sm text-muted-foreground">
          {t(isLoading ? 'common.loading' : 'access.noPeople')}
        </p>
      )}
    </div>
  )
}
