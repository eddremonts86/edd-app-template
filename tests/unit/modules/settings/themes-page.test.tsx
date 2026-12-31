import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { ThemesPage } from '@/modules/settings/ui/themes/ThemesPage'

const api = vi.hoisted(() => ({
  data: {} as unknown,
  denied: [] as string[],
  activate: vi.fn(async (_input: unknown) => {}),
  create: vi.fn(),
  remove: vi.fn(),
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { name?: string }) =>
      options?.name ? `${key} ${options.name}` : key,
  }),
}))
vi.mock('@/modules/users', () => ({
  useCurrentUser: () => ({ can: (id: string) => !api.denied.includes(id) }),
}))
vi.mock('@/modules/settings/api/theme.queries', () => ({
  useThemes: () => ({ data: api.data, refetch: vi.fn() }),
  useThemeActions: () => ({
    activate: { mutateAsync: api.activate, isPending: false },
    create: { mutate: api.create, isPending: false },
    remove: { mutate: api.remove, isPending: false },
  }),
}))
vi.mock('@/modules/settings/ui/themes/ThemeEditor', () => ({
  ThemeEditor: ({ theme }: { theme: { name: string } }) => <p>editing {theme.name}</p>,
}))

const theme = (id: string, name: string, modes: string[]) => {
  const version = Object.fromEntries(modes.map((mode) => [mode, {}]))
  return { id, name, applied: version, draft: version, history: [], updatedAt: '' }
}

const card = (name: string) => within(screen.getByRole('heading', { name }).closest('li')!)
const choose = async (name: string, trigger: string, item: string) => {
  fireEvent.click(card(name).getByRole('button', { name: `settings.themes.${trigger} ${name}` }))
  fireEvent.click(await screen.findByRole('menuitem', { name: item }))
}

beforeEach(() => {
  vi.clearAllMocks()
  api.denied = []
  api.data = {
    active: { light: 'b', dark: 'b' },
    themes: [theme('a', 'Alba', ['light', 'dark']), theme('b', 'Bosque', ['light', 'dark'])],
  }
})

describe('ThemesPage', () => {
  it('leads with the theme in use', () => {
    render(<ThemesPage />)
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Bosque',
      'settings.themes.default',
      'Alba',
    ])
    expect(card('Bosque').getByText('settings.themes.inUse')).toBeTruthy()
  })

  it('switches a theme on in both modes at once', async () => {
    render(<ThemesPage />)
    await choose('Alba', 'useNamed', 'settings.themes.mode.both')
    await waitFor(() =>
      expect(api.activate.mock.calls.map(([input]) => input)).toEqual([
        { mode: 'light', id: 'a' },
        { mode: 'dark', id: 'a' },
      ]),
    )
  })

  it('goes back to Default by using it', async () => {
    render(<ThemesPage />)
    await choose('settings.themes.default', 'useNamed', 'settings.themes.mode.dark')
    await waitFor(() => expect(api.activate.mock.calls).toEqual([[{ mode: 'dark', id: null }]]))
  })

  it('offers only the modes a theme covers', async () => {
    api.data = { active: { light: null, dark: null }, themes: [theme('n', 'Noche', ['dark'])] }
    render(<ThemesPage />)
    fireEvent.click(card('Noche').getByRole('button', { name: 'settings.themes.useNamed Noche' }))
    const items = await screen.findAllByRole('menuitem')
    expect(items.map((item) => item.textContent)).toEqual(['settings.themes.mode.dark'])
  })

  it('offers only what the reader may do', () => {
    api.denied = ['create', 'update', 'publish', 'delete'].map((action) => `themes.${action}`)
    render(<ThemesPage />)
    expect(screen.getByRole('heading', { name: 'Alba' })).toBeTruthy()
    expect(screen.queryAllByRole('button')).toEqual([])
  })

  it('asks before deleting', async () => {
    render(<ThemesPage />)
    await choose('Alba', 'more', 'settings.themes.delete')
    expect(api.remove).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'settings.themes.delete' }))
    expect(api.remove).toHaveBeenCalledWith({ id: 'a' })
  })

  it('does not offer to delete the theme in use', async () => {
    render(<ThemesPage />)
    fireEvent.click(card('Bosque').getByRole('button', { name: 'settings.themes.more Bosque' }))
    const item = await screen.findByRole('menuitem', { name: 'settings.themes.delete' })
    expect(item.getAttribute('aria-disabled')).toBe('true')
  })

  it('creates a theme from the one chosen, under a name that follows it', async () => {
    render(<ThemesPage />)
    fireEvent.click(screen.getByRole('button', { name: 'settings.themes.create' }))
    const dialog = within(await screen.findByRole('dialog'))
    fireEvent.click(dialog.getByRole('radio', { name: 'Alba' }))
    fireEvent.click(dialog.getByRole('radio', { name: 'settings.themes.mode.dark' }))
    fireEvent.click(dialog.getByRole('button', { name: 'settings.themes.createAndEdit' }))
    expect(api.create.mock.calls[0]![0]).toEqual({
      name: 'settings.themes.copyOf Alba',
      modes: ['dark'],
      from: 'a',
    })
  })
})
