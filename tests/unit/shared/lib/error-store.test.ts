// @vitest-environment node
import { describe, expect, it } from 'vite-plus/test'
import { describeFailure, maskMessage, maskPath } from '@/shared/lib/observability/error-store'

describe('what is stored of a failure', () => {
  it('names no person and gives no key away', () => {
    expect(maskPath('/api/users/8d2f1c3e-aaaa-bbbb-cccc-1234567890ab/export')).toBe(
      '/api/users/:id/export',
    )
    expect(maskPath('/reset-password/kJ8sPq2LmN0xYz')).toBe('/reset-password/:id')
    expect(maskPath('/api/ai/chat/completions')).toBe('/api/ai/chat/completions')
    expect(maskMessage('Key (email)=(ana@example.com) is taken')).toBe('Key (email)=(…) is taken')
    expect(maskMessage('postgres://me:secret@db.host/app refused')).toBe('… refused')
    expect(maskMessage('invalid name: "Ana Pérez"')).toBe('invalid name: "…"')
  })

  it('keeps the name of what broke', () => {
    expect(maskMessage('relation "ai_usage" does not exist')).toBe(
      'relation "ai_usage" does not exist',
    )
  })

  it('takes the reason of a failed query, not the query with its values', () => {
    const failed = new Error('Failed query: select … params: ana@example.com', {
      cause: new Error('connection refused'),
    })
    expect(describeFailure(failed)).toBe('connection refused')
  })

  it.each(['Unauthorized', 'Forbidden', 'unknown_role', '[{"code":"invalid"}]'])(
    'leaves out %s, which is an answer and not a failure',
    (message) => expect(describeFailure(new Error(message))).toBeNull(),
  )

  it('leaves out redirects', () => expect(describeFailure(new Response())).toBeNull())
})
