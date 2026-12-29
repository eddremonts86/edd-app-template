import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEVTOOLS_STORAGE_KEY } from '@/modules/settings/model'
import { DevToolsPage } from '@/modules/settings/ui/DevToolsPage'
import { SystemSettings } from '@/modules/settings/ui/SystemSettings'

const state = vi.hoisted(() => ({ permissions: [] as string[], setTheme: vi.fn() }))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}))
vi.mock('@/modules', () => ({
  getSettingsNavigation: () => [
    { id: 'system', items: [{ title: 'Database', url: '/database' }] },
    { id: 'billing', items: [{ title: 'Billing', url: '/billing' }] },
  ],
}))
vi.mock('@/modules/users', () => ({
  useCurrentUser: () => ({
    roleKey: 'user',
    can: (permission: string) => state.permissions.includes(permission),
  }),
}))
vi.mock('@/shared/lib/i18n', () => ({
  languageNames: { en: 'English' },
  setLocale: vi.fn(),
  supportedLanguages: ['en'],
}))
vi.mock('@/shared/providers/theme-context', () => ({
  useTheme: () => ({ theme: 'light', setTheme: state.setTheme }),
}))
vi.mock('@/modules/settings/ui/themes/lazy', () => ({
  ThemesPage: ({ children }: { children: ReactNode }) => (
    <>
      {children}
      <p>themes</p>
    </>
  ),
}))

beforeEach(() => {
  state.permissions = []
  state.setTheme.mockClear()
  localStorage.clear()
})

describe('Appearance', () => {
  it('saves the mode as it is picked, and keeps the themes to who may change them', () => {
    const { unmount } = render(<SystemSettings />)
    fireEvent.click(screen.getByRole('button', { name: 'theme.dark' }))
    expect(state.setTheme).toHaveBeenCalledWith('dark')
    expect(screen.queryByText('themes')).toBeNull()
    unmount()

    state.permissions = ['themes.read']
    render(<SystemSettings />)
    expect(screen.getByText('themes')).toBeTruthy()
    expect(screen.getByText('settings.appearance.forYou')).toBeTruthy()
  })
})

describe('DevToolsPage', () => {
  it('saves the switch as it is flipped and links the pages modules add to the section', () => {
    render(<DevToolsPage />)
    fireEvent.click(screen.getByRole('switch'))
    expect(localStorage.getItem(DEVTOOLS_STORAGE_KEY)).toBe('true')
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true')
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['Database'])
  })
})
