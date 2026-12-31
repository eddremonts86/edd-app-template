import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { permissionCatalogue } from '@/modules/core/permissions'
import { ACTIONS, usePermissionNames } from './permission-names'

/** Every permission by group, with a switch each. `note` and `mark` say where a value comes from. */
export function PermissionList({
  allowed,
  onChange,
  note,
  mark,
  only,
  disabled,
}: Readonly<{
  allowed: (id: string) => boolean
  onChange: (id: string, allowed: boolean) => void
  note?: (id: string) => ReactNode
  mark?: (id: string) => ReactNode
  only?: (id: string) => boolean
  disabled?: boolean
}>) {
  const { t } = useTranslation()
  const names = usePermissionNames()
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<string[]>([ACTIONS[0]!.split('.')[0]!])

  const term = search.trim().toLowerCase()
  const shown = ACTIONS.filter(
    (id) =>
      (!only || only(id) || (permissionCatalogue.has(`chat:${id}`) && only(`chat:${id}`))) &&
      names.full(id).toLowerCase().includes(term),
  )
  const groups = [...new Set(shown.map((id) => id.split('.')[0]!))]

  return (
    <div className="space-y-2">
      <Input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={t('access.searchPermission')}
        aria-label={t('access.searchPermission')}
      />
      {groups.length === 0 && (
        <p className="py-4 text-sm text-muted-foreground">{t('access.noPermissions')}</p>
      )}
      <Accordion
        multiple
        // What a search or a filter leaves is short enough to show open.
        value={term || only ? groups : open}
        onValueChange={(next) => setOpen(next as string[])}
      >
        {groups.map((group) => {
          const all = ACTIONS.filter((id) => id.startsWith(`${group}.`))
          return (
            <AccordionItem key={group} value={group}>
              <AccordionTrigger>
                <span className="flex-1">{names.resource(all[0]!)}</span>
                <span className="font-normal text-muted-foreground">
                  {t('access.countOf', { count: all.filter(allowed).length, total: all.length })}
                </span>
              </AccordionTrigger>
              <AccordionContent>
                <ul className="divide-y">
                  {shown
                    .filter((id) => id.startsWith(`${group}.`))
                    .map((id) => {
                      const chat = `chat:${id}`
                      return (
                        <li key={id} className="space-y-2 py-3">
                          <div className="flex items-center justify-between gap-4">
                            <div className="min-w-0">
                              <p className="font-medium">{names.action(id)}</p>
                              {names.hint(id) && (
                                <p className="text-xs text-muted-foreground">{names.hint(id)}</p>
                              )}
                              {note && (
                                <div className="text-xs text-muted-foreground">{note(id)}</div>
                              )}
                            </div>
                            <div className="flex shrink-0 items-center gap-3">
                              {mark?.(id)}
                              <Switch
                                aria-label={names.full(id)}
                                checked={allowed(id)}
                                onCheckedChange={(next) => onChange(id, next)}
                                disabled={disabled}
                              />
                            </div>
                          </div>
                          {permissionCatalogue.has(chat) && (
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Checkbox
                                  aria-label={names.full(chat)}
                                  // The chat can do nothing the person cannot.
                                  checked={allowed(id) && allowed(chat)}
                                  disabled={disabled || !allowed(id)}
                                  onCheckedChange={(next) => onChange(chat, next)}
                                />
                                {t('access.alsoInChat')}
                              </label>
                              {mark?.(chat)}
                            </div>
                          )}
                        </li>
                      )
                    })}
                </ul>
              </AccordionContent>
            </AccordionItem>
          )
        })}
      </Accordion>
    </div>
  )
}

/** Stays in sight while there is something to save. */
export function SaveBar({
  message,
  pending,
  canSave = true,
  onDiscard,
  onSave,
  discard,
  save,
}: Readonly<{
  message: string
  pending: boolean
  canSave?: boolean
  onDiscard: () => void
  onSave: () => void
  discard: ReactNode
  save: ReactNode
}>) {
  return (
    <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 text-card-foreground shadow-md">
      <p role="status" className="text-sm">
        {message}
      </p>
      <div className="flex gap-2">
        <Button variant="outline" onClick={onDiscard} disabled={pending}>
          {discard}
        </Button>
        <Button onClick={onSave} disabled={pending || !canSave}>
          {save}
        </Button>
      </div>
    </div>
  )
}
