/**
 * seed-admin.ts
 *
 * Creates the default admin user so you can always log in at /auth without
 * registering manually. An account that already exists keeps its password and role.
 *
 * Reads credentials from environment variables — set them in .env:
 *   DEFAULT_ADMIN_EMAIL=admin@example.com
 *   DEFAULT_ADMIN_PASSWORD=Passw0rd!234
 *
 * Usage: pnpm db:seed:admin
 * Safe to run on every deploy. To recover a locked-out admin, run it once with
 * SEED_ADMIN_RESET=true: it puts the password and the super_admin role back.
 */

import { hashPassword } from 'better-auth/crypto'
import postgres from 'postgres'

const __NODE_ENV = process.env.NODE_ENV
const __adminEmailEnv = process.env.DEFAULT_ADMIN_EMAIL
const __adminPasswordEnv = process.env.DEFAULT_ADMIN_PASSWORD

// In production, refuse to fall back to hardcoded dev credentials.
// Prevents an unconfigured Coolify deploy from ending up with a
// well-known admin account on the public internet.
if (__NODE_ENV === 'production' && (!__adminEmailEnv || !__adminPasswordEnv)) {
  console.error(
    '❌  Refusing to seed admin in production: DEFAULT_ADMIN_EMAIL and ' +
      'DEFAULT_ADMIN_PASSWORD must be set explicitly in the Coolify env panel.',
  )
  process.exit(1)
}

const DATABASE_URL = process.env.DATABASE_URL
const email = process.env.DEFAULT_ADMIN_EMAIL ?? 'admin@example.com'
const password = process.env.DEFAULT_ADMIN_PASSWORD ?? 'Passw0rd!234'
const name = 'Admin'
const reset = process.env.SEED_ADMIN_RESET === 'true'

if (!DATABASE_URL) {
  console.error('❌  DATABASE_URL is not set. Check your .env file.')
  process.exit(1)
}

async function main() {
  const sql = postgres(DATABASE_URL!, { max: 1, prepare: false })

  try {
    const hashedPassword = await hashPassword(password)
    const now = new Date()

    const [existing] = await sql`SELECT id FROM auth_users WHERE email = ${email}`

    if (existing) {
      // Better Auth >= 1.7 looks the credential account up by account_id === the
      // user id. Rows seeded by older versions of this script stored the email
      // there, which fails every sign-in with INVALID_EMAIL_OR_PASSWORD.
      await sql`
        UPDATE auth_accounts
        SET account_id = user_id, updated_at = now()
        WHERE user_id = ${existing.id}
          AND provider_id = 'credential'
          AND account_id <> user_id
      `
      if (!reset) {
        console.log(`✅  ${email} already exists: password and role left as they are`)
        return
      }
    }

    // One transaction: half an account would be skipped by the next run.
    await sql.begin(async (tx) => {
      const userId = existing?.id ?? crypto.randomUUID()

      if (existing) {
        await tx`
          UPDATE auth_users
          SET role = 'super_admin', email_verified = true, updated_at = now()
          WHERE id = ${userId}
        `
      } else {
        await tx`
          INSERT INTO auth_users (id, name, email, email_verified, role, created_at, updated_at)
          VALUES (${userId}, ${name}, ${email}, true, 'super_admin', ${now}, ${now})
        `
      }

      await tx`
        INSERT INTO auth_accounts (
          id, user_id, account_id, provider_id, password, created_at, updated_at
        )
        VALUES (
          ${crypto.randomUUID()}, ${userId}, ${userId}, 'credential',
          ${hashedPassword}, ${now}, ${now}
        )
        ON CONFLICT (account_id, provider_id) DO UPDATE
          SET password = EXCLUDED.password,
              updated_at = now()
      `

      // The app reads permissions from its own users row. Without one here, the first
      // sign-in would create it with the default role, `user`.
      const profiles = await tx`
        UPDATE users
        SET role = 'super_admin', auth_user_id = ${userId}, updated_at = now()
        WHERE auth_user_id = ${userId} OR email = ${email}
        RETURNING id
      `
      if (profiles.length === 0) {
        await tx`
          INSERT INTO users (id, name, email, role, provider, auth_user_id)
          VALUES (${crypto.randomUUID()}, ${name}, ${email}, 'super_admin', 'better-auth', ${userId})
        `
      }
    })

    console.log(`✅  Super admin user ready: ${email}`)
  } finally {
    await sql.end({ timeout: 5 })
  }
}

main().catch((err) => {
  console.error('❌  seed-admin failed:', err)
  process.exit(1)
})
