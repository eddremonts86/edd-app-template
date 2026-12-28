import { useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useTQMutation, useTQuery } from '@/shared/lib/query'
import { toast } from '@/shared/lib/toast'
import type { ThemeErrorCode } from './theme-store.server'
import {
  activateThemeFn,
  applyThemeFn,
  createThemeFn,
  deleteThemeFn,
  listThemesFn,
  restoreThemeFn,
  saveThemeDraftFn,
} from './theme.fn'

const themeKeys = { all: ['themes'] as const }

export const useThemes = () =>
  useTQuery(themeKeys.all, () => listThemesFn(), { cache: 'standard', retry: false })

const ERROR_CODES: ThemeErrorCode[] = ['stale', 'contrast', 'active', 'missing', 'mode']

function useThemeMutation<TVariables, TData>(
  name: string,
  mutationFn: (variables: TVariables) => Promise<TData>,
) {
  const { t } = useTranslation()
  const router = useRouter()

  return useTQMutation<TData, Error, TVariables>(['themes', name], mutationFn, {
    invalidateKeys: [themeKeys.all],
    // The root route keeps the active theme until told otherwise.
    onSuccess: () => void router.invalidate(),
    onError: (error) => {
      const code = ERROR_CODES.find((known) => error.message === known) ?? 'unknown'
      toast.error(t(`settings.themes.errors.${code}`))
    },
  })
}

type Input<Fn extends (options: never) => unknown> = Parameters<Fn>[0] extends { data: infer Data }
  ? Data
  : never

export const useThemeActions = () => ({
  create: useThemeMutation('create', (data: Input<typeof createThemeFn>) =>
    createThemeFn({ data }),
  ),
  save: useThemeMutation('save', (data: Input<typeof saveThemeDraftFn>) =>
    saveThemeDraftFn({ data }),
  ),
  apply: useThemeMutation('apply', (data: Input<typeof applyThemeFn>) => applyThemeFn({ data })),
  restore: useThemeMutation('restore', (data: Input<typeof restoreThemeFn>) =>
    restoreThemeFn({ data }),
  ),
  remove: useThemeMutation('delete', (data: Input<typeof deleteThemeFn>) =>
    deleteThemeFn({ data }),
  ),
  activate: useThemeMutation('activate', (data: Input<typeof activateThemeFn>) =>
    activateThemeFn({ data }),
  ),
})
