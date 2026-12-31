import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { StoredTheme } from '@/modules/settings/api/theme-store.server'
import { hexToOklch } from '@/modules/settings/model/color'
import { COLOR_TOKENS, type ThemeVersion } from '@/modules/settings/model/theme'
import { ThemeEditor } from '@/modules/settings/ui/themes/ThemeEditor'

const api = vi.hoisted(() => ({
  close: vi.fn(),
  restore: vi.fn(),
  save: vi.fn(async (_input: unknown) => ({ updatedAt: 'later' })),
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { language: 'en' },
    t: (key: string, options?: { number?: string | number }) =>
      options?.number ? `${key} ${options.number}` : key,
  }),
}))
vi.mock('@tanstack/react-router', () => ({ useBlocker: () => ({ status: 'idle' }) }))
vi.mock('@/modules/users', () => ({ useCurrentUser: () => ({ can: () => true }) }))
vi.mock('@/modules/settings/api/theme.queries', () => ({
  useThemeActions: () => ({
    save: { mutateAsync: api.save, isPending: false },
    apply: { mutateAsync: vi.fn(), isPending: false },
    restore: { mutate: api.restore, isPending: false },
  }),
}))
vi.mock('@/modules/settings/ui/themes/ThemePreview', () => ({
  ThemePreview: ({ mode }: { mode: string }) => <p>preview {mode}</p>,
}))

const open = (
  draft: ThemeVersion = { light: {}, dark: {} },
  history: StoredTheme['history'] = [],
) =>
  render(
    <ThemeEditor
      theme={{ id: 'a', name: 'Alba', applied: draft, draft, history, updatedAt: 'now' }}
      active={{ light: null, dark: null }}
      onReload={() => {}}
      onClose={api.close}
    />,
  )
const tab = (id: string) => screen.getByRole('tab', { name: `settings.themes.tab.${id}` })
const row = (token: string) =>
  screen.getByRole('button', {
    name: new RegExp(`^settings\\.themes\\.token\\.${token}(settings|#)`),
  })

beforeEach(() => vi.clearAllMocks())

describe('ThemeEditor', () => {
  it('reaches every color through its tabs, once', () => {
    open()
    const found = ['brand', 'surfaces', 'sidebar', 'status'].flatMap((id) => {
      fireEvent.click(tab(id))
      return within(screen.getByRole('tabpanel'))
        .getAllByRole('button')
        .map(
          (button) =>
            /settings\.themes\.token\.([a-z-]+?(?: \d)?)(?=settings|#)/.exec(
              button.textContent!,
            )?.[1],
        )
        .filter((token) => token !== undefined)
        .map((token) => token.replace(' ', '-'))
    })
    expect(found.sort()).toEqual([...COLOR_TOKENS].sort())
  })

  it('moves the linked brand colors together, and saves them', () => {
    open()
    fireEvent.change(screen.getByLabelText('settings.themes.hex'), { target: { value: '#036639' } })
    fireEvent.click(screen.getByRole('button', { name: 'settings.themes.saveDraft' }))
    const saved = api.save.mock.calls[0]![0] as { draft: ThemeVersion }
    expect(Object.keys(saved.draft.light!.colors!).sort()).toEqual([
      'primary',
      'ring',
      'sidebar-primary',
      'sidebar-ring',
    ])
    expect(saved.draft.dark).toEqual({})
  })

  it('opens one color at a time', () => {
    open()
    expect(row('primary').getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(row('secondary'))
    expect(row('primary').getAttribute('aria-expanded')).toBe('false')
    expect(row('secondary').getAttribute('aria-expanded')).toBe('true')
  })

  it('says so when the mode out of sight cannot be read, and goes there', () => {
    const grey = hexToOklch('#777777')!
    open({ light: {}, dark: { colors: { background: grey, foreground: grey } } })
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'settings.themes.apply' }).disabled,
    ).toBe(true)
    // Closed until asked for: opening by itself would push the color bars away mid-drag.
    expect(screen.queryByRole('button', { name: /settings\.themes\.otherMode/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /settings\.themes\.unreadable/ }))
    fireEvent.click(screen.getByRole('button', { name: /settings\.themes\.otherMode/ }))
    expect(screen.getAllByRole('button', { name: 'settings.themes.fix' }).length).toBeGreaterThan(0)
  })

  it('goes back at once when nothing changed, and asks when something did', async () => {
    open()
    const back = screen.getByRole('button', { name: 'settings.themes.title' })
    fireEvent.click(back)
    expect(api.close).toHaveBeenCalledTimes(1)

    fireEvent.change(screen.getByLabelText('settings.themes.hex'), { target: { value: '#036639' } })
    fireEvent.click(back)
    expect(api.close).toHaveBeenCalledTimes(1)
    const dialog = within(await screen.findByRole('alertdialog'))
    fireEvent.click(dialog.getByRole('button', { name: 'settings.themes.leave' }))
    expect(api.close).toHaveBeenCalledTimes(2)
  })

  it('groups the history by day and restores the version chosen, unless work would be lost', () => {
    const version = { light: {}, dark: {} }
    open(version, [
      { version, by: 'me', at: '2026-12-29T12:00:05' },
      { version, by: 'me', at: '2026-12-29T12:00:01' },
      { version, by: 'me', at: '2026-12-27T12:00:00' },
    ])
    fireEvent.click(tab('history'))
    expect(screen.getAllByRole('heading', { level: 4 })).toHaveLength(2)
    const restore = () =>
      screen.getAllByRole<HTMLButtonElement>('button', { name: 'settings.themes.restoreNamed' })
    fireEvent.click(restore()[2]!)
    expect(api.restore).toHaveBeenCalledWith({ id: 'a', updatedAt: 'now', index: 2 })

    fireEvent.change(screen.getByLabelText('settings.themes.name'), { target: { value: 'Otra' } })
    expect(restore().every((button) => button.disabled)).toBe(true)
    expect(screen.getByText('settings.themes.historyDirty')).toBeTruthy()
  })
})
