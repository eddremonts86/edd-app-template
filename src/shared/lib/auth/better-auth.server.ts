import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin } from 'better-auth/plugins'
import { userAc } from 'better-auth/plugins/admin/access'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import {
  isEmailConfigured,
  renderPasswordResetEmail,
  renderVerificationEmail,
  sendEmail,
} from '@/modules/email'
import { getDb } from '@/shared/lib/db/index'
import { authAccounts, authSessions, authUsers, authVerifications } from '@/shared/lib/db/schema'
import { logger } from '@/shared/lib/observability'
import { getBetterAuthSecret, getBetterAuthUrl } from './config'

const db = getDb()

/** Loaded on demand and optional: a message is never lost over its colours. */
async function themeColors() {
  try {
    const { readEmailColors } = await import('@/modules/settings/api/email-colors.server')
    return await readEmailColors()
  } catch {
    return undefined
  }
}

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: authUsers,
      session: authSessions,
      account: authAccounts,
      verification: authVerifications,
    },
  }),
  baseURL: getBetterAuthUrl(),
  secret: getBetterAuthSecret(),
  emailAndPassword: {
    enabled: true,
    // Only when something can deliver the link; unconfigured, sign-up keeps working and every
    // message is captured in email_outbox for dev and E2E (modules/email/README.md).
    requireEmailVerification: isEmailConfigured(),
    sendResetPassword: async ({ user, url }) => {
      const message = renderPasswordResetEmail('en', url, await themeColors())
      // Not awaited: the answer to the request does not depend on the mail service.
      void sendEmail({ to: user.email, ...message, kind: 'password-reset', link: url }).catch(() =>
        logger.error('auth.password_reset.send_failed', {}),
      )
    },
    // A new password ends the sessions opened with the old one.
    revokeSessionsOnPasswordReset: true,
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      const message = renderVerificationEmail('en', url, await themeColors())
      await sendEmail({ to: user.email, ...message, kind: 'verification', link: url })
    },
  },
  plugins: [
    // The app's own server functions manage accounts. On its defaults this plugin also gives
    // role `admin` its own HTTP endpoints (passwords, impersonation) that ignore `super_admin`.
    admin({ roles: { admin: userAc, user: userAc } }),
    tanstackStartCookies(),
  ],
})
