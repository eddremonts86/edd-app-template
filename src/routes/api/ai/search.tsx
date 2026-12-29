import { createFileRoute } from '@tanstack/react-router'
import type { SearchRequestBody } from '@/modules/ai'
import { buildSearchSystemPrompt, normalizeSearchMessages } from '@/modules/ai/prompts'
import { retrieveContext } from '@/modules/ai/rag/retrieval'
import {
  createJsonErrorResponse,
  createJsonResponse,
  getErrorMessage,
  dispatchProviderChat,
  modelChoice,
  refuseAiUse,
  resolveProviderRuntime,
} from '@/modules/ai/server'
import type { ChatMessages } from '@/modules/ai/server'
import { isE2E } from '@/shared/lib/env'

const DEFAULT_OLLAMA_SEARCH_MODEL = process.env.AI_OLLAMA_MODEL || 'qwen3.5:0.8b'

const handleSearchPost = async ({ request }: { request: Request }) => {
  const refusal = await refuseAiUse()
  if (refusal) return refusal

  try {
    const body = (await request.json()) as SearchRequestBody
    const query = body.query

    if (!query) {
      return createJsonErrorResponse('MISSING_QUERY', 400)
    }

    if (isE2E) {
      return createJsonResponse({
        id: 'e2e-search-mock',
        role: 'assistant',
        content: `E2E mock search result for: ${query}`,
      })
    }

    const choice: Partial<SearchRequestBody> = await modelChoice(body)

    const providerRuntime = await resolveProviderRuntime({
      requestedProviderId: choice.providerId,
      requestedModel: choice.model,
      autoModelFallback: DEFAULT_OLLAMA_SEARCH_MODEL,
    })
    if (!providerRuntime.ok) {
      return providerRuntime.response
    }

    const {
      runtime: { config: finalConfig, provider, providerId, resolvedModel },
    } = providerRuntime

    let ragContext = ''
    try {
      ragContext = await retrieveContext(query)
    } catch {
      ragContext = ''
    }

    const systemPrompt = buildSearchSystemPrompt(ragContext)
    const messages = normalizeSearchMessages(query, systemPrompt)

    return dispatchProviderChat({
      provider,
      providerId,
      config: finalConfig,
      resolvedModel,
      messages: messages as unknown as ChatMessages,
      params: choice.params,
    })
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('[ai] search failed:', getErrorMessage(error))
    return createJsonErrorResponse('SEARCH_FAILED', 500)
  }
}

export const Route = createFileRoute('/api/ai/search')({
  component: () => null,
  server: {
    handlers: {
      POST: handleSearchPost,
    },
  },
})
