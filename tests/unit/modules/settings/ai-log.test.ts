import { describe, expect, it } from 'vite-plus/test'
import { type AuditLog, summarizeLogs } from '@/modules/settings/model/ai-log'

const now = Date.parse('2026-12-29T12:00:00Z')
const log = (part: Partial<AuditLog>): AuditLog => ({
  timestamp: '2026-12-29T10:00:00Z',
  locale: 'es',
  query: '',
  providerId: 'ollama',
  model: 'm',
  ...part,
})

describe('summarizeLogs', () => {
  it('counts the questions of a week, and times only the ones answered', () => {
    expect(
      summarizeLogs(
        [
          log({ status: 'ok', durationMs: 1000 }),
          log({ status: 'ok', durationMs: 3000 }),
          log({ status: 'error', durationMs: 5 }),
          log({ status: 'ok', durationMs: 4000, providerId: 'openai' }),
          // From before it was recorded, a settings change, and an old one.
          log({}),
          log({ locale: '' }),
          log({ timestamp: '2026-12-20T10:00:00Z', status: 'error' }),
        ],
        now,
      ),
    ).toEqual({
      questions: 5,
      failed: 1,
      averages: [
        { providerId: 'openai', ms: 4000 },
        { providerId: 'ollama', ms: 2000 },
      ],
    })
  })
})
