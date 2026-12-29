import { chat } from '@tanstack/ai'
import { describe, expect, it, vi } from 'vite-plus/test'
import { createAiChatResponse } from '@/modules/ai/server/chat-execution'

vi.mock('@tanstack/ai', () => ({
  chat: vi.fn(() => new ReadableStream()),
  toServerSentEventsResponse: vi.fn(() => new Response('ok')),
}))

const call = (providerId: 'openai' | 'anthropic', conversationId?: string) => {
  createAiChatResponse({
    provider: { id: providerId, label: providerId, buildAdapter: () => () => ({}) as never },
    providerId,
    config: { parameters: { max_tokens: 4096 } } as never,
    resolvedModel: 'model',
    messages: [],
    conversationId,
  })
  return vi.mocked(chat).mock.lastCall![0] as Record<string, any>
}

describe('createAiChatResponse', () => {
  it('always sends the thread id that chat() requires', () => {
    expect(call('openai', 'conv-1').threadId).toBe('conv-1')
    expect(call('openai').threadId).toEqual(expect.any(String))
  })

  it('passes Anthropic thinking as the reasoning option, not as a model option', () => {
    const options = call('anthropic')
    expect(options.reasoning).toEqual({ level: 'high', budgetTokens: 2048 })
    expect(options.modelOptions).not.toHaveProperty('thinking')
    expect(call('openai')).not.toHaveProperty('reasoning')
  })
})
