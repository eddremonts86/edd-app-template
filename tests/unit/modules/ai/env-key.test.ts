import { afterAll, describe, expect, it, vi } from 'vite-plus/test'

// The defaults read the environment when first imported.
vi.stubEnv('MINIMAX_API_KEY', 'env-key')
vi.stubEnv('MINIMAX_BASE_URL', 'https://proxy.example.test/v1')
const { resolveAiConfig } = await import('@/modules/ai/config/resolver')

describe('the MiniMax key from the environment', () => {
  afterAll(() => vi.unstubAllEnvs())

  it.each([
    ['the address the environment names', 'https://proxy.example.test/v1', 'env-key'],
    ['MiniMax itself', 'https://api.minimax.io/v1', 'env-key'],
    ['MiniMax, other domain', 'https://api.minimaxi.chat/v1', 'env-key'],
    ['another host', 'https://elsewhere.example.test/v1', ''],
    ['a look-alike host', 'https://api.minimax.io.example.test/v1', ''],
    ['MiniMax over plain http', 'http://api.minimax.io/v1', ''],
  ])('with %s saved', (_case, baseUrl, expected) => {
    expect(resolveAiConfig('minimax', { baseUrl }).apiKey).toBe(expected)
  })

  it('also withholds a copy of it saved on disk, and keeps a different key', () => {
    const baseUrl = 'https://elsewhere.example.test/v1'
    expect(resolveAiConfig('minimax', { baseUrl, apiKey: 'env-key' }).apiKey).toBe('')
    expect(resolveAiConfig('minimax', { baseUrl, apiKey: 'their-own' }).apiKey).toBe('their-own')
  })

  it('leaves local providers alone', () => {
    const local = resolveAiConfig('ollama', { baseUrl: 'http://gpu.lan:11434/v1', apiKey: 'x' })
    expect(local).toMatchObject({ baseUrl: 'http://gpu.lan:11434/v1', apiKey: 'x' })
  })
})
