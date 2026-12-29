import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { buildDefaultConfig } from '@/modules/ai/config/defaults'
import { KEY_MASK } from '@/modules/ai/server/secrets'
import { Route as completions } from '@/routes/api/ai/chat/completions'
import { Route as chat } from '@/routes/api/ai/chat/route'
import { Route as configStore } from '@/routes/api/ai/config-store'
import { Route as models } from '@/routes/api/ai/models'
import { Route as search } from '@/routes/api/ai/search'
import { Route as status } from '@/routes/api/ai/status'
import { Route as testConnection } from '@/routes/api/ai/test-connection'
import { hasDefaultPermission } from '@/modules/core/permissions'

const caller = vi.hoisted(() => ({ role: null as string | null }))
const provider = vi.hoisted(() => ({
  readPersistedAiConfigOrEmpty: vi.fn(async () => ({
    activeProvider: 'minimax',
    providers: { minimax: { apiKey: 'server-secret', token: '' } },
  })),
  writePersistedAiConfig: vi.fn(async (config: object) => config),
  discoverConfiguredProviderModels: vi.fn(async () => ({ models: [] })),
  discoverModelsFromConfig: vi.fn(async () => ({ models: [] })),
  testProviderConnection: vi.fn(async () => ({ success: true })),
  withConfiguredConnection: vi.fn(async (config: object) => ({
    ...config,
    baseUrl: 'https://configured.test/v1',
  })),
  getProviderStatuses: vi.fn(async () => []),
}))

// The guards answer like the real ones, from the project's own role map.
vi.mock('@/shared/lib/auth/authorize', () => ({
  requirePermission: vi.fn(async (_context: unknown, permission: string) => {
    if (!caller.role) throw new Error('Unauthorized')
    if (!hasDefaultPermission(caller.role, permission)) throw new Error('Forbidden')
  }),
  isAllowed: vi.fn(async (permission: string) =>
    Boolean(caller.role && hasDefaultPermission(caller.role, permission)),
  ),
  requireSuperAdmin: vi.fn(async () => {
    if (caller.role !== 'super_admin') throw new Error('Forbidden')
  }),
}))
vi.mock('@/shared/lib/auth/server', () => ({
  requireAuthUser: vi.fn(async () => {
    if (!caller.role) throw new Error('Unauthorized')
    return { userId: 'user-1' }
  }),
}))
vi.mock('@/modules/ai/server', async () => ({
  ...(await import('@/modules/ai/server/http')),
  ...(await import('@/modules/ai/server/access')),
  ...(await import('@/modules/ai/server/secrets')),
  ...(await import('@/modules/ai/server/chat-handler')),
  ...(await import('@/modules/ai/server/openai-compat')),
  ...provider,
  getErrorMessage: String,
  normalizeIncomingChatMessages: (messages: unknown[]) => messages,
}))
vi.mock('@/modules/ai/rag/retrieval', () => ({ retrieveContext: vi.fn() }))
vi.mock('@/modules/ai/audit', () => ({ logAudit: vi.fn(async () => undefined) }))
// Chat and search answer with their canned reply instead of calling a model.
vi.mock('@/shared/lib/env', () => ({ isE2E: true }))

type Handler = (context: { request: Request }) => Promise<Response>
const handler = (route: unknown, method: string) =>
  (route as { options: { server: { handlers: Record<string, Handler> } } }).options.server.handlers[
    method
  ]

const body = {
  activeProvider: 'minimax',
  provider: 'minimax',
  baseUrl: 'https://api.minimax.io/v1',
  query: 'status',
  messages: [{ role: 'user', content: 'hi' }],
  providers: {},
}
const call = (route: unknown, method: string, payload: object = body) =>
  handler(
    route,
    method,
  )({
    request: new Request('http://localhost/api/ai', {
      method,
      body: method === 'GET' ? undefined : JSON.stringify(payload),
    }),
  })

const adminOnly = [
  ['config-store', configStore, 'GET'],
  ['config-store', configStore, 'POST'],
  ['config-store', configStore, 'PUT'],
  ['models', models, 'GET'],
  ['models', models, 'POST'],
  ['test-connection', testConnection, 'POST'],
] as const

const signedIn = [
  ['status', status, 'GET'],
  ['search', search, 'POST'],
  ['chat', chat, 'POST'],
  ['chat/completions', completions, 'POST'],
] as const

const noProviderCalls = () =>
  Object.values(provider).forEach((fn) => expect(fn).not.toHaveBeenCalled())

describe('AI API access', () => {
  beforeEach(() => vi.clearAllMocks())

  it.each(adminOnly)('%s %s is for administrators', async (_name, route, method) => {
    caller.role = null
    expect((await call(route, method)).status).toBe(401)
    caller.role = 'user'
    expect((await call(route, method)).status).toBe(403)
    noProviderCalls()
    caller.role = 'admin'
    expect((await call(route, method)).status).toBe(200)
  })

  it.each(signedIn)('%s %s needs a session', async (_name, route, method) => {
    caller.role = null
    expect((await call(route, method)).status).toBe(401)
    noProviderCalls()
    caller.role = 'user'
    expect((await call(route, method)).status).toBe(200)
  })

  it.each(['GET', 'POST'])('config-store never sends a key back (%s)', async (method) => {
    caller.role = 'admin'
    const response = await call(configStore, method, {
      activeProvider: 'minimax',
      providers: { minimax: { ...buildDefaultConfig('minimax'), apiKey: 'server-secret' } },
    })
    const text = await response.text()

    expect(text).not.toContain('server-secret')
    expect(text).toContain(KEY_MASK)
  })

  it.each([
    ['models', models],
    ['test-connection', testConnection],
  ])('%s refuses a metadata address', async (_name, route) => {
    caller.role = 'super_admin'
    const response = await call(route, 'POST', { ...body, baseUrl: 'http://169.254.169.254/' })

    expect(response.status).toBe(400)
    noProviderCalls()
  })

  it.each([
    ['models', models, provider.discoverModelsFromConfig],
    ['test-connection', testConnection, provider.testProviderConnection],
  ])('%s calls only the configured address for an admin', async (_name, route, called) => {
    const sent = { ...body, baseUrl: 'https://elsewhere.test/v1' }
    caller.role = 'admin'
    await call(route, 'POST', sent)
    caller.role = 'super_admin'
    await call(route, 'POST', sent)

    const calls = (called as ReturnType<typeof vi.fn>).mock.calls
    expect(calls.map(([config]) => config.baseUrl)).toEqual([
      'https://configured.test/v1',
      'https://elsewhere.test/v1',
    ])
  })

  it.each([
    ['admin', false],
    ['super_admin', true],
  ])('config-store takes the connection from %s: %s', async (role, connection) => {
    caller.role = role
    await call(configStore, 'PUT', { activeProvider: 'minimax', providers: {} })

    expect(provider.writePersistedAiConfig).toHaveBeenCalledWith(expect.anything(), { connection })
  })
})
