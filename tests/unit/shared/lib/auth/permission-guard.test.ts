// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vite-plus/test'
import { permissionCatalogue } from '@/modules/core/permissions'

/**
 * A new feature cannot ship unprotected by accident: every server function and API route
 * either checks a permission or is listed below with the reason it does not.
 */
const WITHOUT_PERMISSION: Record<string, string> = {
  createContactMessageFn: 'public: the landing page contact form',
  getCapabilitiesFn: 'public: which integrations are configured',
  getSocialLinksFn: 'public: shown on the landing page',
  getActiveThemeFn: 'public: the look every visitor gets',
  subscribeToStarterUpdatesFn: 'public: newsletter form',
  getAppAuthSession: 'public: who is signed in, if anyone',
  getPasswordResetAvailability: 'public: the sign-in page',
  ensureAppAuthSession: 'signed in: the caller’s own session',
  getMyAccountFn: 'signed in: the caller’s own profile and sessions',
  closeMySessionsFn: 'signed in: the caller’s own sessions',
  readMyNoticesFn: 'signed in: the caller’s own notices',
  syncAuthenticatedUserFn: 'signed in: the caller’s own profile',
  'routes/api/ai/chat/route.tsx': 'signed in: checked in the chat handler',
  'routes/api/ai/chat/completions.tsx': 'signed in: checked in the chat handler',
  'routes/api/ai/search.tsx': 'signed in: documentation search',
  'routes/api/ai/status.tsx': 'signed in: provider status',
  'routes/api/auth/$.ts': 'public: the auth library',
  'routes/api/billing/webhook.tsx': 'public: verified by Stripe’s signature',
  'routes/api/health.tsx': 'public: health check',
  'routes/api/contact-messages/export.ts': 'checked in the module’s exportContactMessages',
  'routes/api/users/export.ts': 'checked in the module’s exportUsers',
}

const CHECK =
  /\b(requirePermission|isAllowed|chatMay|requireSuperAdmin)\(|\bdenied\('|\brefuseAccess\('/

const SRC = join(process.cwd(), 'src')
const sources = readdirSync(SRC, { recursive: true, encoding: 'utf-8' })
  .filter((file) => /\.tsx?$/.test(file))
  .map((file) => ({
    file: file.replaceAll('\\', '/'),
    code: readFileSync(join(SRC, file), 'utf-8'),
  }))

const entryPoints = sources.flatMap(({ file, code }) => {
  if (/createFileRoute\('\/api\//.test(code)) return [{ name: file, code, helpers: [] as string[] }]
  // Each top-level declaration that builds a server function, up to the next one.
  const blocks = code.split(/^(?=(?:export )?(?:const|async function|function) )/m)
  const nameOf = (block: string) => /(?:const|function) (\w+)/.exec(block)?.[1] ?? file
  // A local helper that checks counts for whoever hands it the request's context.
  const helpers = blocks
    .filter((block) => block.startsWith('async function') && CHECK.test(block))
    .map(nameOf)
  return blocks
    .filter((block) => block.includes('createServerFn('))
    .map((block) => ({ name: nameOf(block), code: block, helpers }))
})

describe('permission guard', () => {
  it('checks a permission in every server entry point not listed as open', () => {
    const unchecked = entryPoints
      .filter(
        ({ code, helpers }) =>
          !CHECK.test(code) && !helpers.some((helper) => code.includes(`${helper}(context)`)),
      )
      .map(({ name }) => name)

    expect(unchecked.filter((name) => !(name in WITHOUT_PERMISSION))).toEqual([])
    // And nothing stays on the list after it is gone or starts checking.
    expect(Object.keys(WITHOUT_PERMISSION).filter((name) => !unchecked.includes(name))).toEqual([])
  })

  it('checks only permissions that a module declares', () => {
    const used =
      /(?:requirePermission\([^,()]*,\s*|isAllowed\(|chatMay\(|refuseAccess\(|denied\(|\bcan\((?:\w+, )?|requiredPermission: |listUserIdsWithPermission\()'([\w.-]+)'/g
    const unknown = sources.flatMap(({ file, code }) =>
      [...code.matchAll(used)]
        .filter(([, permission]) => !permissionCatalogue.has(permission))
        .map(([, permission]) => `${file}: ${permission}`),
    )

    expect(unknown).toEqual([])
  })

  it.each(['en', 'es', 'dk'])('has a %s name for every permission', (language) => {
    const { settings } = JSON.parse(
      readFileSync(join(SRC, `shared/lib/i18n/locales/${language}/common.json`), 'utf-8'),
    )
    const missing = [...permissionCatalogue.keys()].filter((permission) => {
      const [resource, action] = permission.replace('chat:', '').split('.')
      return !settings.permissions.resources[resource] || !settings.permissions.actions[action]
    })

    expect(missing).toEqual([])
  })

  it('lets the chat reach the database only through its registry of sources', () => {
    const elsewhere = sources
      .filter(({ file }) => file.startsWith('modules/ai/'))
      .filter(({ file }) => file !== 'modules/ai/server/chat-sources.ts')
      .filter(({ code }) => /shared\/lib\/db|\bgetDb\b|\bloadDb\b/.test(code))

    // The token counter has the module's own table, and must never know of any other.
    expect(elsewhere.map(({ file }) => file)).toEqual(['modules/ai/server/usage-store.ts'])
    expect(elsewhere[0]!.code).not.toMatch(/shared\/lib\/db\/(schema|index)|chat-sources/)
    expect(elsewhere[0]!.code.match(/\.(from|insert|update|delete)\(\w*/g)).toEqual([
      '.insert(aiUsage',
      '.from(aiUsage',
    ])
  })
})
