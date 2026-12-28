import { describe, expect, it, vi } from 'vite-plus/test'
import { withConfiguredConnection, writePersistedAiConfig } from '@/modules/ai/server/config-store'
import { isAllowedProviderUrl, KEY_MASK, maskKeys, restoreKeys } from '@/modules/ai/server/secrets'

const file = vi.hoisted(() => ({
  readStoredAiConfig: vi.fn(),
  readAiConfig: vi.fn(),
  writeAiConfig: vi.fn(),
}))
vi.mock('@/modules/ai/config/file-store', () => file)

const url = 'https://api.example.test/v1'

describe('provider keys', () => {
  it('masks every key, at any depth, and leaves blanks alone', () => {
    expect(maskKeys({ providers: { a: { apiKey: 'secret', token: '' } } })).toEqual({
      providers: { a: { apiKey: KEY_MASK, token: '' } },
    })
  })

  it.each([
    ['the mask, same address', KEY_MASK, url, 'saved'],
    ['the mask, another address', KEY_MASK, 'https://other.test/v1', ''],
    ['a new key', 'typed', url, 'typed'],
    ['a new key typed after the mask', `${KEY_MASK}typed`, url, 'typed'],
    ['a cleared field', '', url, ''],
  ])('reads %s', (_case, apiKey, baseUrl, expected) => {
    expect(restoreKeys({ apiKey, baseUrl }, { apiKey: 'saved' }, url).apiKey).toBe(expected)
  })

  it('saves the stored key back, and never the one from the environment', async () => {
    file.readStoredAiConfig.mockResolvedValue({ providers: { openai: { apiKey: 'on-disk' } } })
    // What the resolver returns: the environment fills in minimax.
    file.readAiConfig.mockResolvedValue({
      providers: {
        openai: { baseUrl: url, apiKey: 'on-disk' },
        minimax: { baseUrl: url, apiKey: 'from-env' },
      },
    })
    const fromBrowser = { baseUrl: url, apiKey: KEY_MASK }

    await writePersistedAiConfig(
      {
        activeProvider: 'openai',
        providers: { openai: fromBrowser, minimax: fromBrowser },
      } as never,
      { connection: true },
    )

    const written = file.writeAiConfig.mock.calls[0]?.[0]
    expect(written.providers.openai.apiKey).toBe('on-disk')
    expect(written.providers.minimax.apiKey).toBe('')
  })

  it('takes only model settings from whoever may not change the connection', async () => {
    file.writeAiConfig.mockClear()
    const saved = { baseUrl: url, apiKey: 'on-disk', endpoints: { chat: '/chat' }, parameters: {} }
    file.readStoredAiConfig.mockResolvedValue({ providers: { openai: saved } })
    file.readAiConfig.mockResolvedValue({
      providers: {
        openai: saved,
        minimax: { baseUrl: url, apiKey: 'from-env', endpoints: {}, parameters: {} },
      },
    })
    const sent = {
      baseUrl: 'https://elsewhere.test/v1',
      apiKey: 'other',
      endpoints: { chat: '@elsewhere.test' },
      parameters: { model: 'picked' },
      additionalParams: '{"seed":1}',
    }

    await writePersistedAiConfig(
      { activeProvider: 'minimax', providers: { openai: sent, minimax: sent } } as never,
      { connection: false },
    )

    const written = file.writeAiConfig.mock.calls[0]?.[0]
    expect(written.activeProvider).toBe('minimax')
    const { parameters, additionalParams } = sent
    expect(written.providers.openai).toEqual({ ...saved, parameters, additionalParams })
    expect(written.providers.minimax).toEqual({
      baseUrl: url,
      endpoints: {},
      parameters,
      additionalParams,
    })
    await expect(
      withConfiguredConnection({ ...sent, provider: 'openai' } as never),
    ).resolves.toEqual({ ...saved, parameters: sent.parameters })
  })

  it.each([
    ['http://localhost:11434', true],
    ['http://192.168.1.20:8080/v1', true],
    ['https://api.openai.com/v1', true],
    ['file:///etc/hosts', false],
    ['http://169.254.169.254/latest', false],
    ['http://[fe80::1]/', false],
    ['http://metadata.google.internal/', false],
    ['not a url', false],
  ])('allows %s: %s', (value, allowed) => {
    expect(isAllowedProviderUrl(value)).toBe(allowed)
  })
})
