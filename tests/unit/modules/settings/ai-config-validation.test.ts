// @vitest-environment node
import { describe, expect, it, vi } from 'vite-plus/test'
import { buildDefaultConfig, normalizeStore } from '@/modules/ai/config/defaults'
import { aiConfigStoreSchema, createAiConfigSchema } from '@/modules/ai/config/schema'
import { Route } from '@/routes/api/ai/config-store'

const write = vi.hoisted(() => vi.fn(async (config: object) => config))
const record = vi.hoisted(() => vi.fn(async (_entry: object) => undefined))
vi.mock('@/modules/ai/audit', () => ({ logAudit: record }))
vi.mock('@/shared/lib/auth/server', () => ({
  requireAuthUser: async () => ({ userId: 'user-1', email: 'me@example.com' }),
}))
vi.mock('@/modules/ai/server', async () => ({
  ...(await import('@/modules/ai/server/http')),
  ...(await import('@/modules/ai/server/secrets')),
  refuseAccess: async () => null,
  mayEditConnection: async () => true,
  writePersistedAiConfig: write,
}))

const invalidPaths = (changes: object) => {
  const result = createAiConfigSchema().safeParse({ ...buildDefaultConfig('ollama'), ...changes })
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'))
}

const save = (body: unknown) => {
  const handlers = (Route.options.server?.handlers ?? {}) as unknown as {
    PUT: (context: { request: Request }) => Promise<Response>
  }
  return handlers.PUT({
    request: new Request('http://app/api/ai/config-store', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  })
}

describe('AI settings validation', () => {
  it('accepts what a fresh installation holds', () => {
    expect(aiConfigStoreSchema.safeParse(normalizeStore(null)).success).toBe(true)
  })

  it.each([
    ['baseUrl', { baseUrl: 'localhost:11434' }],
    ['port', { port: 70000 }],
    ['timeout', { timeout: 0 }],
    ['additionalParams', { additionalParams: '{not json' }],
    [
      'parameters.temperature',
      { parameters: { ...buildDefaultConfig('ollama').parameters, temperature: 3 } },
    ],
    ['endpoints.chat', { endpoints: { chat: ' ', models: '/models' } }],
  ])('rejects a wrong %s', (path, changes) => {
    expect(invalidPaths(changes)).toEqual([path])
  })

  it('does not save what is invalid, and names the field', async () => {
    const store = normalizeStore(null)
    store.providers.ollama.port = 0

    const response = await save(store)

    expect(response.status).toBe(400)
    expect((await response.json()).message).toContain('providers.ollama.port')
    expect(write).not.toHaveBeenCalled()
  })

  it('saves a valid configuration', async () => {
    const response = await save(normalizeStore(null))

    expect(response.status).toBe(200)
    expect(write).toHaveBeenCalledOnce()
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ query: 'AI settings saved', user: 'me@example.com' }),
    )
  })
})
