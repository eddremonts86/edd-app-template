import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { SettingsLayout } from '@/modules/settings/ui/SettingsLayout'

const state = vi.hoisted(() => ({ pathname: '', permissions: [] as string[] }))

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
  Outlet: () => <p>page</p>,
  useLocation: () => ({ pathname: state.pathname }),
}))
vi.mock('@/modules', () => ({ getSettingsNavigation: () => [] }))
vi.mock('@/modules/users', () => ({
  useCurrentUser: () => ({
    roleKey: 'user',
    can: (permission: string) => state.permissions.includes(permission),
  }),
}))
vi.mock('@/shared/ui/NoAccess', () => ({ NoAccess: () => <p>no access</p> }))

const sections = () => screen.getAllByRole('button').map((button) => button.textContent)

beforeEach(() => {
  state.pathname = '/dashboard/settings/system'
  state.permissions = []
})

describe('SettingsLayout', () => {
  it('shows only preferences to someone without permissions', () => {
    render(<SettingsLayout />)
    expect(sections()).toEqual(['settings.nav.config'])
  })

  it('goes from what everyone changes to what few should touch', () => {
    state.permissions = [
      'ai_settings.update',
      'site_settings.update',
      'ai_log.read',
      'dev_tools.use',
    ]
    render(<SettingsLayout />)
    expect(sections()).toEqual([
      'settings.nav.config',
      'settings.nav.branding',
      'settings.nav.ai',
      'settings.nav.system',
    ])
  })

  it('opens Preferences on Appearance, the one page of it', () => {
    state.permissions = ['ai_settings.update', 'site_settings.update']
    render(<SettingsLayout />)
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'settings.nav.appearance',
    ])
  })

  it('opens the AI logs, and not the AI configuration, to who may only read logs', () => {
    state.permissions = ['ai_log.read']
    state.pathname = '/dashboard/settings/ai_logs'
    const { unmount } = render(<SettingsLayout />)
    expect(screen.getByText('settings.nav.aiLogs')).toBeTruthy()
    expect(screen.queryByText('settings.nav.aiConfig')).toBeNull()
    expect(screen.getByText('page')).toBeTruthy()
    unmount()

    state.pathname = '/dashboard/settings/ia_config'
    render(<SettingsLayout />)
    expect(screen.getByText('no access')).toBeTruthy()
  })
})
