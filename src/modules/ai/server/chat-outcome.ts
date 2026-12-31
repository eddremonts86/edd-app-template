import type { AuditEntry, AuditError } from '@/modules/ai/audit'
import { toOpenAiUsage } from './openai-compat'

export type ChatOutcome = Pick<AuditEntry, 'status' | 'error' | 'promptTokens' | 'completionTokens'>

const FAILURES: Array<[AuditError, RegExp]> = [
  ['limit', /\b429\b|rate.?limit|quota|too many requests|insufficient.?(balance|credit)/i],
  ['credentials', /\b40[13]\b|unauthori[sz]ed|forbidden|api.?key|authentication/i],
  ['timeout', /time[d ]*.?out|\baborted\b/i],
  [
    'unreachable',
    /fetch failed|econn|enotfound|ehostunreach|network|socket|terminated|\b50[234]\b/i,
  ],
  ['model', /model.*(not found|does not exist|not supported)|\b404\b/i],
]

/** The provider's message reduced to a kind of failure that is safe to keep and to show. */
export const classifyFailure = (message: string): AuditError =>
  FAILURES.find(([, pattern]) => pattern.test(message))?.[0] ?? 'other'

/** What one line of the reply says about how it went. */
function readLine(line: string): ChatOutcome | undefined {
  if (!line.startsWith('data:')) return
  let event: Record<string, unknown>
  try {
    event = JSON.parse(line.slice(5)) as Record<string, unknown>
  } catch {
    return
  }
  if (event.type === 'RUN_ERROR') {
    // Adapters put the text at `message`, the local streamers under `error`.
    const message = event.message ?? (event.error as { message?: unknown } | undefined)?.message
    return { status: 'error', error: classifyFailure(typeof message === 'string' ? message : '') }
  }
  if (event.type === 'RUN_FINISHED') {
    const usage = toOpenAiUsage(Array.isArray(event.usage) ? event.usage[0] : event.usage)
    if (usage?.total_tokens) {
      return { promptTokens: usage.prompt_tokens, completionTokens: usage.completion_tokens }
    }
  }
}

/** Hands the reply on untouched, and reports once how it ended. */
export async function watchReply(
  reply: Response,
  report: (outcome: ChatOutcome) => void,
): Promise<Response> {
  if (!reply.ok) {
    report({ status: 'error', error: classifyFailure(await reply.clone().text()) })
    return reply
  }
  if (!reply.body) {
    report({ status: 'ok' })
    return reply
  }

  const reader = reply.body.getReader()
  const decoder = new TextDecoder()
  let tail = ''
  let outcome: ChatOutcome = { status: 'ok' }
  let stopped = false

  const read = (text: string) => {
    const lines = (tail + text).split('\n')
    tail = lines.pop() ?? ''
    for (const line of lines) outcome = { ...outcome, ...readLine(line) }
  }

  // Pushed from `start`, as in openai-compat: the dev server stalls on a stream that is pulled.
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (stopped) return
          if (done) break
          read(decoder.decode(value, { stream: true }))
          controller.enqueue(value)
        }
        read('\n')
        report(outcome)
        controller.close()
      } catch (error) {
        if (stopped) return
        report({
          ...outcome,
          status: 'error',
          error: classifyFailure(error instanceof Error ? error.message : ''),
        })
        controller.error(error)
      }
    },
    cancel(reason) {
      stopped = true
      report({ ...outcome, status: 'stopped' })
      return reader.cancel(reason)
    },
  })

  return new Response(body, { status: reply.status, headers: reply.headers })
}
