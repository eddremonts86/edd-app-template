import { describe, expect, it, vi } from 'vite-plus/test'
import { handleChatPost } from '@/modules/ai/server/chat-handler'

const dispatch = vi.hoisted(() =>
  vi.fn(async (_request: { messages: unknown }) => new Response('ok')),
)

vi.mock('@/modules/ai/server/access', () => ({
  refuseAiUse: vi.fn(async () => null),
  modelChoice: vi.fn(async () => ({})),
}))
vi.mock('@/modules/ai/server/chat-dispatch', () => ({ dispatchProviderChat: dispatch }))
vi.mock('@/modules/ai/server/provider-runtime', () => ({
  resolveProviderRuntime: vi.fn(async () => ({ ok: true, runtime: {} })),
}))
vi.mock('@/modules/ai/audit', () => ({ logAudit: vi.fn(async () => undefined) }))
vi.mock('@/modules/ai/server/usage-store', () => ({ recordUsage: vi.fn(async () => undefined) }))
vi.mock('@/shared/lib/env', () => ({ isE2E: false }))
vi.mock('@/shared/lib/auth/server', () => ({
  requireAuthUser: vi.fn(async () => ({ userId: 'user-1' })),
}))

const systemPromptFor = async (cookie?: string) => {
  dispatch.mockClear()
  await handleChatPost({
    request: new Request('http://localhost/api/ai/chat/completions', {
      method: 'POST',
      headers: cookie ? { cookie } : {},
      body: JSON.stringify({ messages: [{ role: 'user', content: 'hola' }] }),
    }),
  })
  return JSON.stringify(dispatch.mock.calls[0]?.[0].messages)
}

describe('chat answer language', () => {
  it('follows the language the app is shown in', async () => {
    expect(await systemPromptFor('theme=dark; locale=es')).toContain('respond in Spanish')
    expect(await systemPromptFor('locale=dk')).toContain('respond in Danish')
    expect(await systemPromptFor()).toContain('respond in English')
  })
})
