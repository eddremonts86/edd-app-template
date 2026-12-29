import type { QueryKey } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { z } from 'zod'
import { useTQMutation, useTQuery } from '@/shared/lib/query'
import { toast } from '@/shared/lib/toast'
import { isBuiltInRole } from '../model/permissions'
import {
  type createRoleSchema,
  type deleteRoleSchema,
  type savePersonAccessSchema,
  type saveRoleSchema,
  createRoleFn,
  deleteRoleFn,
  getAccessFn,
  getPersonAccessFn,
  getRolesFn,
  savePersonAccessFn,
  saveRoleFn,
} from './access.fn'
import { getUsersFn } from './users.fn'
import { userKeys } from './users.queries'

const accessKeys = {
  all: ['access'] as const,
  overview: ['access', 'overview'] as const,
  roles: ['access', 'roles'] as const,
  person: (id: string) => ['access', 'person', id] as const,
}

export type AccessOverview = Awaited<ReturnType<typeof getAccessFn>>
export type RoleAccess = AccessOverview['roles'][number]

export const useAccess = (options?: { enabled?: boolean }) =>
  useTQuery(accessKeys.overview, () => getAccessFn(), {
    cache: 'standard',
    enabled: options?.enabled !== false,
  })
export const useRoles = () =>
  useTQuery(accessKeys.roles, () => getRolesFn(), { cache: 'standard', retry: false })
export const usePersonAccess = (id: string) =>
  useTQuery(accessKeys.person(id), () => getPersonAccessFn({ data: id }), { cache: 'standard' })

export const usePeople = (query: { search?: string; roleKey?: string }) =>
  useTQuery(
    [...userKeys.lists(), 'people', query],
    async () =>
      (
        await getUsersFn({
          data: {
            search: query.search,
            filters: { roleKey: query.roleKey },
            sort: 'name',
            direction: 'asc',
            limit: 20,
          },
        })
      ).data,
    { cache: 'standard' },
  )

/** Its own name, or the translated one of a built-in role. */
export function useRoleLabel() {
  const { t } = useTranslation()
  return (role: { key: string; name?: string | null }) =>
    isBuiltInRole(role.key) ? t(`access.builtIn.${role.key}.name`) : (role.name ?? role.key)
}

const CODES = ['role_name_taken', 'unknown_role', 'unknown_person']

function useAccessMutation<TInput, TData>(name: string, run: (input: TInput) => Promise<TData>) {
  const { t } = useTranslation()
  const invalidateKeys: QueryKey[] = [accessKeys.all, userKeys.all]
  return useTQMutation<TData, Error, TInput>(['access', name], run, {
    invalidateKeys,
    successMessage: t('access.saved'),
    onError: ({ message }) => {
      const code = message.includes('last super admin')
        ? 'last_super_admin'
        : (CODES.find((known) => message === known) ?? 'unknown')
      toast.error(t(`access.errors.${code}`))
    },
  })
}

export const useCreateRole = () =>
  useAccessMutation('create', (data: z.input<typeof createRoleSchema>) => createRoleFn({ data }))
export const useSaveRole = () =>
  useAccessMutation('save-role', (data: z.input<typeof saveRoleSchema>) => saveRoleFn({ data }))
export const useDeleteRole = () =>
  useAccessMutation('delete', (data: z.input<typeof deleteRoleSchema>) => deleteRoleFn({ data }))
export const useSavePersonAccess = () =>
  useAccessMutation('save-person', (data: z.input<typeof savePersonAccessSchema>) =>
    savePersonAccessFn({ data }),
  )
