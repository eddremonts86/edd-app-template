import { describe, expect, it, vi } from 'vite-plus/test'
import type { AiConfigFormData } from '@/modules/ai/config'
import { classifyFailure, watchReply } from '@/modules/ai/server/chat-outcome'
import { streamLmStudioChat } from '@/modules/ai/server/chat-streaming'

const sse = (...events: unknown[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('')

/** A reply cut into pieces of `size`, as a network does. */
function reply(text: string, size = 7) {
  const bytes = new TextEncoder().encode(text)
  return new Response(
    new ReadableStream({
      start(controller) {
        for (let at = 0; at < bytes.length; at += size) {
          controller.enqueue(bytes.slice(at, at + size))
        }
        controller.close()
      },
    }),
  )
}

describe('watchReply', () => {
  it('hands the reply on untouched and reports its tokens', async () => {
    const text = sse(
      { type: 'TEXT_MESSAGE_CONTENT', delta: 'Señor ✓' },
      { type: 'RUN_FINISHED', usage: { promptTokens: 12, completionTokens: 3 } },
    )
    const report = vi.fn()
    expect(await (await watchReply(reply(text), report)).text()).toBe(text)
    expect(report.mock.calls).toEqual([[{ status: 'ok', promptTokens: 12, completionTokens: 3 }]])
  })

  it('reports a failure in the middle of a reply, wherever its text is', async () => {
    for (const event of [
      { type: 'RUN_ERROR', message: '429 rate limit' },
      { type: 'RUN_ERROR', error: { message: '429 rate limit' } },
    ]) {
      const report = vi.fn()
      await (await watchReply(reply(sse(event)), report)).text()
      expect(report.mock.calls).toEqual([[{ status: 'error', error: 'limit' }]])
    }
  })

  it('reports a refusal, and leaves its body to be read', async () => {
    const report = vi.fn()
    const refused = new Response('{"error":"model \\"x\\" not found"}', { status: 500 })
    expect(await (await watchReply(refused, report)).text()).toContain('not found')
    expect(report).toHaveBeenCalledWith({ status: 'error', error: 'model' })
  })

  it('reports once a reply its reader walked away from, and stops the provider', async () => {
    const cancel = vi.fn()
    const report = vi.fn()
    const watched = await watchReply(new Response(new ReadableStream({ cancel })), report)
    await watched.body!.cancel()
    expect(cancel).toHaveBeenCalled()
    expect(report.mock.calls).toEqual([[{ status: 'stopped' }]])
  })
})

it('waits for the tokens LM Studio sends after its last word', async () => {
  const fetched = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(
      reply(
        `${sse(
          { choices: [{ delta: { content: 'Hi' } }] },
          { choices: [{ delta: {}, finish_reason: 'stop' }] },
          { choices: [], usage: { prompt_tokens: 9, completion_tokens: 1, total_tokens: 10 } },
        )}data: [DONE]\n\n`,
      ),
    )
  const report = vi.fn()
  const answer = await streamLmStudioChat({
    config: {
      provider: 'lm-studio',
      baseUrl: 'http://localhost:1234/v1',
      endpoints: { chat: '/chat/completions', models: '/models' },
      parameters: {},
    } as unknown as AiConfigFormData,
    messages: [{ role: 'user', content: 'Hi' }],
    resolvedModel: 'm',
  })
  const text = await (await watchReply(answer, report)).text()
  fetched.mockRestore()

  expect(text.match(/RUN_FINISHED/g)).toHaveLength(1)
  expect(report).toHaveBeenCalledWith({ status: 'ok', promptTokens: 9, completionTokens: 1 })
})

describe('classifyFailure', () => {
  it.each([
    ['fetch failed', 'unreachable'],
    ['The operation timed out', 'timeout'],
    ['401 Incorrect API key provided', 'credentials'],
    ['something else', 'other'],
  ])('%s: %s', (message, kind) => expect(classifyFailure(message)).toBe(kind))
})
