// @vitest-environment node
import { describe, expect, it, vi } from 'vite-plus/test'
import { Route } from '@/routes/api/auth/$'

const sendEmail = vi.hoisted(() => vi.fn())
vi.mock('@/modules/email', () => ({
  isEmailConfigured: () => true,
  renderPasswordResetEmail: () => ({ subject: 's', html: 'h', text: 't' }),
  renderVerificationEmail: () => ({ subject: 's', html: 'h', text: 't' }),
  sendEmail,
}))
vi.mock('@/shared/lib/db/index', () => ({ getDb: () => ({}) }))

describe('password reset on the server', () => {
  it('answers without waiting for the mail, and ends the other sessions', async () => {
    const { auth } = await import('@/shared/lib/auth/better-auth.server')
    const options = auth.options.emailAndPassword
    // A mail service that never answers.
    sendEmail.mockReturnValue(new Promise(() => {}))

    await options.sendResetPassword({
      user: { email: 'ada@example.com' } as never,
      url: 'http://app/reset',
      token: 'x',
    })

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'ada@example.com', kind: 'password-reset' }),
    )
    expect(options.revokeSessionsOnPasswordReset).toBe(true)
  })

  it('refuses a weak new password', async () => {
    const handlers = (Route.options.server?.handlers ?? {}) as unknown as {
      POST: (context: { request: Request }) => Promise<Response>
    }
    const response = await handlers.POST({
      request: new Request('http://app/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ newPassword: 'password', token: 'x' }),
      }),
    })

    expect(response.status).toBe(422)
  })
})
