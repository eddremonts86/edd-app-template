import { useTQMutation, useTQuery } from '@/shared/lib/query'
import { getPermissionsFn, savePermissionsFn, type PermissionChange } from './permissions.fn'

export const permissionKeys = { all: ['permissions'] as const }

export const usePermissions = () =>
  useTQuery(permissionKeys.all, () => getPermissionsFn(), { cache: 'standard' })

export const useSavePermissions = (successMessage: string) =>
  useTQMutation(
    ['permissions', 'save'],
    (changes: PermissionChange[]) => savePermissionsFn({ data: changes }),
    { invalidateKeys: [permissionKeys.all], successMessage },
  )
