// @vitest-environment node
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test'
import { buildDefaultConfig } from '@/modules/ai/config/defaults'
import { getProvider } from '@/modules/ai/providers'
import { createAiChatResponse } from '@/modules/ai/server/chat-execution'

const sent: Record<string, unknown>[] = []
const server = createServer((request, response) => {
  let body = ''
  request.on('data', (chunk) => (body += chunk))
  request.on('end', () => {
    sent.push(JSON.parse(body))
    response.writeHead(400, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error' } }))
  })
})

beforeAll(() => new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready)))
afterAll(() => void server.close())

describe('the request sent to Anthropic', () => {
  it('has no sampling settings next to extended thinking', async () => {
    const config = {
      ...buildDefaultConfig('anthropic'),
      apiKey: 'test-key',
      baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    }

    await createAiChatResponse({
      provider: getProvider('anthropic')!,
      providerId: 'anthropic',
      config,
      resolvedModel: 'claude-sonnet-4-5',
      messages: [{ role: 'user', content: 'hi' }],
    }).text()

    expect(sent[0]).toMatchObject({ thinking: { type: 'enabled' } })
    expect(sent[0]).not.toHaveProperty('top_p')
    expect(sent[0]).not.toHaveProperty('temperature')
  })
})
