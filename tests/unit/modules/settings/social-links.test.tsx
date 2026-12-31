import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import {
  completeUrl,
  isWebUrl,
  parseStoredLinks,
  type SocialLink,
} from '@/modules/settings/model/social-links'
import { SiteSettingsPage } from '@/modules/settings/ui/SiteSettingsPage'

const api = vi.hoisted(() => ({
  query: {} as { data?: unknown; isLoading: boolean },
  mutate: vi.fn(),
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { name?: string }) =>
      options?.name ? `${key} ${options.name}` : key,
  }),
}))
vi.mock('@/modules/settings/api/site-settings.queries', () => ({
  useSocialLinks: () => api.query,
  useUpdateSocialLinks: () => ({ mutate: api.mutate, isPending: false }),
}))
vi.mock('@/shared/ui/brand/AppLogo', () => ({ AppLogo: () => null }))

const saved: SocialLink[] = [
  { platform: 'twitter', label: 'X', href: '', enabled: false },
  { platform: 'github', label: 'GitHub', href: 'https://github.com/me', enabled: true },
]
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })

beforeEach(() => {
  vi.clearAllMocks()
  api.query = { data: saved, isLoading: false }
})

describe('social links', () => {
  it('accepts web addresses only', () => {
    expect(completeUrl(' x.com/me ')).toBe('https://x.com/me')
    expect(isWebUrl('https://x.com/me')).toBe(true)
    expect(isWebUrl(completeUrl('javascript:alert(1)'))).toBe(false)
    expect(isWebUrl('')).toBe(false)
  })

  it('empties a bad stored address, leaves out a bad entry and keeps the rest', () => {
    const [first, second, ...rest] = parseStoredLinks([
      { ...saved[0], href: 'javascript:alert(1)' },
      saved[1],
      { ...saved[1], platform: 'gone' },
      null,
    ])
    expect(first!.href).toBe('')
    expect(second).toEqual(saved[1])
    expect(rest).toEqual([])
    expect(parseStoredLinks(undefined)).toEqual([])
  })

  it('starts from what is stored, even when that arrives late', () => {
    api.query = { isLoading: true }
    const { rerender } = render(<SiteSettingsPage />)
    api.query = { data: saved, isLoading: false }
    rerender(<SiteSettingsPage />)
    expect(screen.getAllByRole<HTMLInputElement>('textbox').map((input) => input.value)).toEqual([
      'https://github.com/me',
    ])
    expect(button('settings.actions.save').disabled).toBe(true)
  })

  const choose = async (name: string) => {
    fireEvent.click(screen.getByRole('combobox', { name: 'settings.socialLinks.add' }))
    fireEvent.click(await screen.findByRole('option', { name }))
  }

  it('adds a network, asks for its address, and saves it completed', async () => {
    render(<SiteSettingsPage />)
    await choose('YouTube')
    fireEvent.click(button('settings.actions.save'))
    expect(api.mutate).not.toHaveBeenCalled()
    expect(screen.getByText('settings.socialLinks.invalid')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('YouTube'), { target: { value: 'youtube.com/@me' } })
    fireEvent.click(button('settings.actions.save'))
    expect(api.mutate).toHaveBeenCalledWith([
      ...saved,
      { platform: 'youtube', label: 'YouTube', href: 'https://youtube.com/@me', enabled: true },
    ])
  })

  it('adds a link of its own, with a name and an icon, and takes it away whole', async () => {
    render(<SiteSettingsPage />)
    await choose('settings.socialLinks.other')
    const dialog = within(await screen.findByRole('dialog'))
    const field = (name: string) => dialog.getByLabelText(`settings.socialLinks.${name}`)
    const done = () =>
      fireEvent.click(dialog.getByRole('button', { name: 'settings.socialLinks.customAdd' }))
    fireEvent.change(field('customName'), { target: { value: 'Reservas' } })
    fireEvent.change(field('customHref'), { target: { value: 'javascript:alert(1)' } })
    fireEvent.click(dialog.getByRole('radio', { name: 'settings.socialLinks.icon.calendar' }))
    done()
    expect(dialog.getByText('settings.socialLinks.invalid')).toBeTruthy()
    fireEvent.change(field('customHref'), { target: { value: 'example.com' } })
    done()
    // Closing the dialog must not have saved the page behind it.
    expect(api.mutate).not.toHaveBeenCalled()

    fireEvent.click(screen.getByText('settings.actions.save'))
    const sent = api.mutate.mock.calls[0]![0] as SocialLink[]
    expect(sent[2]).toMatchObject({
      platform: 'custom',
      label: 'Reservas',
      icon: 'calendar',
      href: 'https://example.com',
    })
    expect(parseStoredLinks(sent)).toEqual(sent)

    fireEvent.click(screen.getByLabelText('settings.socialLinks.remove Reservas'))
    expect(screen.queryByLabelText('Reservas')).toBeNull()
    // Back to what is stored: nothing left to save.
    expect(screen.getByText<HTMLButtonElement>('settings.actions.save').disabled).toBe(true)
  })

  it('takes a network out of the footer and remembers its address', () => {
    render(<SiteSettingsPage />)
    fireEvent.click(button('settings.socialLinks.remove GitHub'))
    fireEvent.click(button('settings.actions.save'))
    expect(api.mutate).toHaveBeenCalledWith([saved[0], { ...saved[1], enabled: false }])
  })
})
