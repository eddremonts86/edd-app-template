import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { ForgotPasswordView } from '@/modules/auth/ui/components/ForgotPasswordView'

// Translations are not loaded here, so texts are matched by their key.
const availability = vi.hoisted(() => vi.fn())
const requestPasswordReset = vi.hoisted(() => vi.fn())
vi.mock('@/shared/lib/auth/app-auth.functions', () => ({
  getPasswordResetAvailability: availability,
}))
vi.mock('@/shared/lib/auth/better-auth-client', () => ({
  authClient: { requestPasswordReset },
}))

const open = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ForgotPasswordView onBack={() => {}} />
    </QueryClientProvider>,
  )

async function askFor(email: string) {
  const button = await screen.findByRole('button', { name: /send reset link/i })
  await vi.waitFor(() => expect(button.hasAttribute('disabled')).toBe(false))
  await act(async () => {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: email } })
  })
  await act(async () => void fireEvent.click(button))
}

describe('forgot password', () => {
  beforeEach(() => {
    availability.mockReset()
    requestPasswordReset.mockReset()
  })

  it('claims no mail when no mail service is set up', async () => {
    availability.mockResolvedValue({ available: false })
    open()

    expect(await screen.findByText('auth.forgotPassword.unavailable')).toBeTruthy()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
    expect(requestPasswordReset).not.toHaveBeenCalled()
  })

  it('asks for the link and says where it leads', async () => {
    availability.mockResolvedValue({ available: true })
    requestPasswordReset.mockResolvedValue({ error: null })
    open()
    await askFor('ada@example.com')

    expect(requestPasswordReset).toHaveBeenCalledWith({
      email: 'ada@example.com',
      redirectTo: '/auth/reset-password',
    })
    expect((await screen.findByRole('status')).textContent).toContain('auth.forgotPassword.sent')
  })

  it('does not claim a mail when the request fails', async () => {
    availability.mockResolvedValue({ available: true })
    requestPasswordReset.mockResolvedValue({ error: { status: 429 } })
    open()
    await askFor('ada@example.com')

    expect((await screen.findByRole('alert')).textContent).toBe('auth.forgotPassword.failed')
    expect(screen.queryByRole('status')).toBeNull()
  })
})
