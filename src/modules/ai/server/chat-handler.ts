import { type AuditEntry, logAudit } from '@/modules/ai/audit'
import type { AiProviderId } from '@/modules/ai/config'
import { buildChatSystemPrompt, resolveLanguageName } from '@/modules/ai/prompts'
import { isE2E } from '@/shared/lib/env'
import { recordFailure } from '@/shared/lib/observability/error-store'
import { readLocaleCookie } from '@/shared/lib/i18n/locale-cookie'
import { modelChoice, refuseAiUse } from './access'
import { dispatchProviderChat } from './chat-dispatch'
import type { ChatMessages } from './chat-execution'
import {
  consolidateChatMessages,
  findLastUserQuery,
  injectReferenceContext,
  isDashboardDomainQuery,
  normalizeIncomingChatMessages,
  type IncomingChatMessage,
} from './chat-messages'
import { classifyFailure, watchReply } from './chat-outcome'
import { getErrorMessage } from './errors'
import { recordUsage } from './usage-store'
import { createJsonErrorResponse, createJsonResponse } from './http'
import { resolveProviderRuntime } from './provider-runtime'

const DEFAULT_OLLAMA_CHAT_MODEL = process.env.AI_OLLAMA_MODEL || 'qwen3.5:0.8b'

type ChatRequestBody = {
  messages: IncomingChatMessage[]
  conversationId?: string
  providerId?: AiProviderId
  model?: string
  params?: {
    temperature?: number
    maxTokens?: number
    topP?: number
  }
}

// Also serves /api/ai/chat/completions, so the session and limit check lives here.
export const handleChatPost = async ({ request }: { request: Request }) => {
  const refusal = await refuseAiUse()
  if (refusal) return refusal

  const startedAt = Date.now()
  // Filled in as the question goes along, and written once its reply has ended.
  let entry: AuditEntry | undefined
  let askerId = ''
  const finish = (outcome: Partial<AuditEntry>) => {
    if (!entry) return
    const ended = { ...entry, ...outcome, durationMs: Date.now() - startedAt }
    void logAudit(ended).catch(() => undefined)
    // A reply is not lost because it could not be counted.
    void recordUsage(askerId, ended).catch((error: unknown) =>
      console.error('[ai] usage not counted:', getErrorMessage(error)),
    )
    if (ended.status === 'error') {
      recordFailure(`ai-chat:${ended.providerId}`, ended.error ?? 'other')
    }
    entry = undefined
  }

  try {
    const body = (await request.json()) as ChatRequestBody
    const rawMessages = Array.isArray(body.messages) ? body.messages : []

    const messages = normalizeIncomingChatMessages(rawMessages)
    if (messages.length === 0) {
      return createJsonErrorResponse('MISSING_MESSAGES', 400)
    }

    if (isE2E) {
      return createJsonResponse({
        id: 'e2e-chat-mock',
        role: 'assistant',
        content: 'E2E mock response',
      })
    }

    const url = new URL(request.url)
    // The chat library sends no locale, so fall back to the app's language cookie.
    const locale =
      url.searchParams.get('locale') || readLocaleCookie(request.headers.get('cookie')) || 'en-US'

    const lastUserQuery = findLastUserQuery(messages)
    const isDashboardQuery = await isDashboardDomainQuery(lastUserQuery)
    const systemPrompt = buildChatSystemPrompt(
      resolveLanguageName(locale),
      isDashboardQuery ? 'dashboard' : 'general',
    )

    messages.unshift({
      role: 'system',
      content: systemPrompt,
    })

    const choice: Partial<ChatRequestBody> = await modelChoice(body)
    const { requireAuthUser } = await import('@/shared/lib/auth/server')
    const asker = await requireAuthUser()
    askerId = asker.userId
    const sources: string[] = []
    entry = {
      timestamp: new Date(startedAt).toISOString(),
      locale,
      query: lastUserQuery ? `${lastUserQuery.slice(0, 50)}...` : 'No content',
      providerId: choice.providerId ?? 'unknown',
      model: choice.model ?? 'unknown',
      user: asker.email ?? asker.userId,
      sources,
    }

    const providerRuntime = await resolveProviderRuntime({
      requestedProviderId: choice.providerId,
      requestedModel: choice.model,
      autoModelFallback: DEFAULT_OLLAMA_CHAT_MODEL,
    })
    if (!providerRuntime.ok) {
      finish({ status: 'error', error: 'unreachable' })
      return providerRuntime.response
    }

    const {
      runtime: { config: finalConfig, provider, providerId, resolvedModel },
    } = providerRuntime

    entry = { ...entry, providerId: providerId || 'unknown', model: resolvedModel ?? 'unknown' }

    await injectReferenceContext(messages, locale, sources)

    const consolidatedMessages = consolidateChatMessages(messages)

    const reply = await dispatchProviderChat({
      provider,
      providerId,
      config: finalConfig,
      resolvedModel,
      messages: consolidatedMessages as ChatMessages,
      params: choice.params,
      conversationId: body.conversationId,
    })
    return await watchReply(reply, finish)
  } catch (error) {
    finish({ status: 'error', error: classifyFailure(getErrorMessage(error)) })
    // The reason stays in the server log: it can name hosts, files and queries.
    console.error('[ai] chat failed:', getErrorMessage(error))
    return createJsonErrorResponse('CHAT_FAILED', 500)
  }
}
