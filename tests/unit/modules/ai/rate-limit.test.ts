import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { refuseAiUse } from '@/modules/ai/server/access'

const session = vi.hoisted(() => ({ userId: '', provider: 'better-auth' }))
vi.mock('@/shared/lib/auth/server', () => ({ requireAuthUser: vi.fn(async () => session) }))
const mayUse = vi.hoisted(() => vi.fn(async () => undefined))
vi.mock('@/shared/lib/auth/authorize', () => ({ requirePermission: mayUse }))

const statuses = async (calls: number) => {
  const seen = []
  for (let i = 0; i < calls; i += 1) seen.push((await refuseAiUse())?.status ?? 200)
  return seen
}

describe('AI usage limit', () => {
  let next = 0
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubEnv('AI_RATE_LIMIT_PER_MINUTE', '2')
    session.userId = `user-${(next += 1)}`
    session.provider = 'better-auth'
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it('refuses the call over the limit, per user, until the minute is over', async () => {
    expect(await statuses(3)).toEqual([200, 200, 429])
    expect((await refuseAiUse())?.headers.get('Retry-After')).toBe('60')

    session.userId = 'someone-else'
    expect(await statuses(1)).toEqual([200])

    session.userId = `user-${next}`
    vi.advanceTimersByTime(60_000)
    expect(await statuses(1)).toEqual([200])
  })

  it('has no limit when set to 0', async () => {
    vi.stubEnv('AI_RATE_LIMIT_PER_MINUTE', '0')
    expect(new Set(await statuses(30))).toEqual(new Set([200]))
  })

  it('defaults to 20 a minute', async () => {
    vi.stubEnv('AI_RATE_LIMIT_PER_MINUTE', '')
    expect((await statuses(21)).lastIndexOf(200)).toBe(19)
  })

  it('refuses whoever may not use the assistant', async () => {
    mayUse.mockRejectedValueOnce(new Error('Forbidden'))
    expect((await refuseAiUse())?.status).toBe(403)
    expect(mayUse).toHaveBeenCalledWith({}, 'ai_chat.use')
  })

  it('does not limit the local auth bypass', async () => {
    session.provider = 'bypass'
    expect(new Set(await statuses(5))).toEqual(new Set([200]))
  })
})
