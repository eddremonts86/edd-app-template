import { spawnSync } from 'node:child_process'
import { hashPassword } from 'better-auth/crypto'
import postgres from 'postgres'

const adminUrl = 'postgresql://postgres:postgres@127.0.0.1:5432/postgres'
const databaseName = 'tanstack_template_auth_e2e'
const databaseUrl = `postgresql://postgres:postgres@127.0.0.1:5432/${databaseName}`

async function waitForPostgresReady() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const admin = postgres(adminUrl, { max: 1, prepare: false })

    try {
      await admin`SELECT 1`
      return
    } catch (error) {
      if (attempt === 19) {
        throw error
      }

      await new Promise((resolve) => setTimeout(resolve, 1000))
    } finally {
      await admin.end({ timeout: 5 }).catch(() => undefined)
    }
  }
}

async function recreateDatabase() {
  const admin = postgres(adminUrl, { max: 1, prepare: false })

  try {
    await admin`
      SELECT pg_terminate_backend(pid)
      FROM pg_stat_activity
      WHERE datname = ${databaseName} AND pid <> pg_backend_pid()
    `
    await admin.unsafe(`DROP DATABASE IF EXISTS "${databaseName}"`)
    await admin.unsafe(`CREATE DATABASE "${databaseName}"`)
  } finally {
    await admin.end({ timeout: 5 })
  }

  // `drizzle-kit push` creates the trigram indexes but not the extension they need.
  const db = postgres(databaseUrl, { max: 1, prepare: false })
  try {
    await db`CREATE EXTENSION IF NOT EXISTS pg_trgm`
  } finally {
    await db.end({ timeout: 5 })
  }
}

function runMigrations() {
  const result = spawnSync(
    'pnpm',
    ['exec', 'drizzle-kit', 'push', '--config=drizzle.config.ts', '--force'],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
      },
    },
  )

  if (result.status !== 0) {
    throw new Error('Failed to run auth-local E2E migrations')
  }
}

async function seedAuthRoles() {
  const db = postgres(databaseUrl, { max: 1, prepare: false })

  try {
    const [{ exists }] = await db<{ exists: string | null }[]>`
      SELECT to_regclass('public.roles') AS exists
    `

    if (!exists) {
      console.log('Skipping role seed: roles table not present in schema')
      return
    }

    await db`
      INSERT INTO roles (id, name, description)
      VALUES
        ('role_admin', 'admin', 'Administrator'),
        ('role_project_manager', 'project_manager', 'Project manager'),
        ('role_user', 'user', 'Standard user')
      ON CONFLICT (id) DO UPDATE
      SET
        name = EXCLUDED.name,
        description = EXCLUDED.description
    `
  } finally {
    await db.end({ timeout: 5 })
  }
}

async function seedDefaultAdmin() {
  const db = postgres(databaseUrl, { max: 1, prepare: false })
  const email = process.env.DEFAULT_ADMIN_EMAIL ?? 'edd_admin@local.com'
  const password = process.env.DEFAULT_ADMIN_PASSWORD ?? 'Passw0rd!234'
  const name = 'Admin'

  try {
    const hashedPassword = await hashPassword(password)
    const userId = crypto.randomUUID()
    const accountId = crypto.randomUUID()
    const now = new Date()

    // `super_admin`, like `scripts/db/seed-admin.ts`. The column defaults to
    // 'user', so the account this suite calls "the default seeded admin" was
    // not one, and the E2E exercised a role the app never bootstraps.
    const [user] = await db<{ id: string }[]>`
      INSERT INTO auth_users (id, name, email, email_verified, role, created_at, updated_at)
      VALUES (${userId}, ${name}, ${email}, true, 'super_admin', ${now}, ${now})
      ON CONFLICT (email) DO UPDATE
      SET name = EXCLUDED.name,
          role = 'super_admin',
          updated_at = now()
      RETURNING id
    `

    await db`
      INSERT INTO auth_accounts (
        id, user_id, account_id, provider_id, password, created_at, updated_at
      )
      VALUES (
        ${accountId},
        ${user.id},
        -- Better Auth >= 1.7 looks the credential account up by
        -- account_id === the user id. This seeded the email instead, which
        -- upserts cleanly and then fails every sign-in with
        -- INVALID_EMAIL_OR_PASSWORD — no session, and /dashboard bounces back
        -- to /auth. scripts/db/seed-admin.ts was fixed for this; this file
        -- was not, so the suite has been one test red ever since.
        ${user.id},
        'credential',
        ${hashedPassword},
        ${now},
        ${now}
      )
      ON CONFLICT (account_id, provider_id) DO UPDATE
      SET password = EXCLUDED.password,
          updated_at = now()
    `

    console.log(`Seeded default admin for auth-local E2E: ${email}`)
  } finally {
    await db.end({ timeout: 5 })
  }
}

async function main() {
  await waitForPostgresReady()
  await recreateDatabase()
  runMigrations()
  await seedAuthRoles()
  await seedDefaultAdmin()
  console.log(`Prepared auth-local E2E database: ${databaseName}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
