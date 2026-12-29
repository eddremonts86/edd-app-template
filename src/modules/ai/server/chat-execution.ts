import { chat, toServerSentEventsResponse } from '@tanstack/ai'
import type { AiConfigFormData, AiProviderId } from '@/modules/ai/config'
import type { ProviderRegistryItem } from '@/modules/ai/providers/types'
import { buildChatModelOptions } from './chat-streaming'
import { buildProviderSpecificOptions } from './provider-models'

export type ChatMessages = Parameters<typeof chat>[0]['messages']

interface ChatStreamOptions {
  provider: ProviderRegistryItem
  config: AiConfigFormData
  providerId: AiProviderId
  resolvedModel: string
  messages: ChatMessages
  params?: {
    temperature?: number
    maxTokens?: number
    topP?: number
  }
  conversationId?: string
}

export function createAiChatResponse(options: ChatStreamOptions): Response {
  const { config, conversationId, messages, params, provider, providerId, resolvedModel } = options

  const adapter = provider.buildAdapter(config)(resolvedModel)
  // `thinking` is only set for Anthropic. TanStack AI 1.x drops it from modelOptions and
  // takes it as the `reasoning` option instead.
  const { thinking, ...baseOptions } = buildChatModelOptions({ providerId, params, config })
  const modelOptions = {
    ...baseOptions,
    ...buildProviderSpecificOptions(providerId, resolvedModel),
  }

  const stream = chat({
    adapter,
    messages,
    // chat() requires a thread id; a request without a conversation gets its own.
    threadId: conversationId || crypto.randomUUID(),
    modelOptions: modelOptions as Parameters<typeof chat>[0]['modelOptions'],
    ...(thinking && { reasoning: { level: 'high', budgetTokens: thinking.budget_tokens } }),
  })

  return toServerSentEventsResponse(stream)
}
