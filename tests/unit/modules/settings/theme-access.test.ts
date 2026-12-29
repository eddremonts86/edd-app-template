// @vitest-environment node
import { describe, expect, it, vi } from 'vite-plus/test'
import * as fns from '@/modules/settings/api/theme.fn'

const store = vi.hoisted(() => vi.fn(async () => ({})))
const guard = vi.hoisted(() =>
  vi.fn(async (_context: unknown, _permission: string) => {
    throw new Error('Forbidden')
  }),
)
// A server function needs a running server; here it is just its handler.
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    const builder = {
      validator: () => builder,
      handler:
        (run: (input: { data?: unknown }) => unknown) => async (input?: { data?: unknown }) =>
          run({ data: input?.data }),
    }
    return builder
  },
}))
vi.mock('@/shared/lib/auth/server', () => ({ requireAuthUser: async () => ({ userId: 'u' }) }))
vi.mock('@/shared/lib/auth/authorize', () => ({ requirePermission: guard }))
vi.mock('@/modules/settings/api/theme-store.server', () => ({
  readActiveTheme: store,
  listThemes: store,
  createTheme: store,
  saveDraft: store,
  applyDraft: store,
  restoreVersion: store,
  deleteTheme: store,
  activateTheme: store,
}))

const seen = { id: 'a', updatedAt: new Date(0).toISOString() }
const calls: Array<[string, () => Promise<unknown>]> = [
  ['list', () => fns.listThemesFn()],
  ['create', () => fns.createThemeFn({ data: { name: 'x', modes: ['light'] } })],
  ['save', () => fns.saveThemeDraftFn({ data: { ...seen, name: 'x', draft: {} } })],
  ['apply', () => fns.applyThemeFn({ data: seen })],
  ['restore', () => fns.restoreThemeFn({ data: { ...seen, index: 0 } })],
  ['delete', () => fns.deleteThemeFn({ data: { id: 'a' } })],
  ['activate', () => fns.activateThemeFn({ data: { mode: 'light', id: null } })],
]

describe('theme server functions', () => {
  it.each(calls)('%s needs site_settings.update', async (_name, call) => {
    await expect(call()).rejects.toThrow('Forbidden')
    expect(guard).toHaveBeenLastCalledWith(undefined, 'site_settings.update')
    expect(store).not.toHaveBeenCalled()
  })
})
