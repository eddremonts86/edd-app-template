import { useQueryClient } from '@tanstack/react-query'
import { Mail, Pencil, Trash2 } from 'lucide-react'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { type DataColumnDef, DataTable, RowActions, useTableData } from '@/shared/ui/tables'
import { type UserRow, usersCollection, usersSource } from '../api/users.table'
import { useCurrentUser } from '../hooks/useCurrentUser'
import { canDeleteUser, canEditUser } from '../model/permissions'
import type { User } from '../model/types'

interface UserTableProps {
  onEdit: (user: User) => void
  onDelete: (user: User) => void
}

const SEARCH_FIELDS = ['name', 'email']
const FILTER_IDS = ['roleKey', 'provider']
const DEFAULT_SORT = { column: 'createdAt', direction: 'desc' } as const

export function UserTable({ onEdit, onDelete }: UserTableProps) {
  const { t } = useTranslation()
  const { roleKey: actorRole, can } = useCurrentUser()
  const table = useTableData<UserRow>({
    collection: usersCollection(useQueryClient()),
    searchFields: SEARCH_FIELDS,
    defaultSort: DEFAULT_SORT,
    filterIds: FILTER_IDS,
    remote: usersSource,
  })

  // TanStack Table rebuilds its entire column model whenever this array
  // changes identity. Keep it stable.
  const columns: DataColumnDef<UserRow>[] = React.useMemo(
    () => [
      {
        accessorKey: 'name',
        header: t('users.table.user'),
        sortable: true,
        className: 'w-[36%]',
        cell: ({ row }) => {
          const user = row.original
          return (
            <div className="flex items-center gap-3">
              <Avatar className="h-9 w-9 border border-border/60">
                <AvatarImage src={user.avatar || undefined} alt={user.name} />
                <AvatarFallback className="bg-primary/10 text-primary font-semibold text-xs">
                  {user.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="font-semibold text-foreground truncate flex items-center gap-2">
                  <span className="truncate">{user.name}</span>
                  {user.provider && user.provider !== 'local' && (
                    <Badge
                      variant="outline"
                      className="text-[9px] uppercase tracking-wider py-0 px-1.5 h-4"
                    >
                      {user.provider === 'clerk' ? 'Clerk' : 'Better Auth'}
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground flex items-center gap-1 truncate font-mono">
                  <Mail className="h-3 w-3 shrink-0" />
                  <span className="truncate">{user.email}</span>
                </p>
              </div>
            </div>
          )
        },
      },
      {
        accessorKey: 'roleKey',
        header: t('users.table.role'),
        sortable: true,
        className: 'w-[18%]',
        cell: ({ row }) => {
          const role = row.original.roleKey ?? 'user'
          const labelKeyMap = {
            super_admin: 'users.form.roleSuperAdmin',
            admin: 'users.form.roleAdmin',
            user: 'users.form.roleUser',
          } as const
          const variantMap = {
            super_admin: 'destructive',
            admin: 'default',
            user: 'secondary',
          } as const
          return <Badge variant={variantMap[role]}>{t(labelKeyMap[role])}</Badge>
        },
      },
      {
        accessorKey: 'provider',
        header: t('users.filters.provider'),
        sortable: true,
        className: 'w-[16%]',
        cell: ({ row }) => (
          <span className="text-xs capitalize">{row.original.provider ?? 'local'}</span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: t('users.table.joined'),
        sortable: true,
        className: 'w-[16%]',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground font-mono">
            {new Date(row.original.createdAt).toLocaleDateString()}
          </span>
        ),
      },
      {
        id: 'actions',
        header: () => <div className="text-right">{t('common.actions.label')}</div>,
        className: 'w-28',
        enableHiding: false,
        // Only what the server would accept: the permission, and nobody above the actor.
        cell: ({ row }) => {
          const target = row.original.roleKey ?? 'user'
          const actions = []
          if (can('users.update') && canEditUser(actorRole, target)) {
            actions.push({
              label: t('common.edit'),
              icon: Pencil,
              onClick: () => onEdit(row.original),
            })
          }
          if (can('users.delete') && canDeleteUser(actorRole, target)) {
            actions.push({
              label: t('common.delete'),
              icon: Trash2,
              destructive: true,
              onClick: () => onDelete(row.original),
            })
          }
          return actions.length > 0 && <RowActions actions={actions} />
        },
      },
    ],
    [t, onEdit, onDelete, actorRole, can],
  )

  const filters = React.useMemo(
    () => [
      {
        id: 'roleKey',
        label: t('users.filters.role'),
        options: [
          { label: t('users.form.roleUser'), value: 'user' },
          { label: t('users.form.roleAdmin'), value: 'admin' },
          { label: t('users.form.roleSuperAdmin'), value: 'super_admin' },
        ],
      },
      {
        id: 'provider',
        label: t('users.filters.provider'),
        options: [
          { label: 'Local', value: 'local' },
          { label: 'Clerk', value: 'clerk' },
          { label: 'Better Auth', value: 'better-auth' },
        ],
      },
    ],
    [t],
  )

  return (
    <DataTable
      table={table}
      columns={columns}
      filters={filters}
      exportFileName={can('users.export') ? 'users-export.csv' : undefined}
    />
  )
}
