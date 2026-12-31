import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { Route } from '@/routes/api/ai/audit'
import { hasDefaultPermission } from '@/modules/core/permissions'

const caller = vi.hoisted(() => ({ role: null as string | null }))
const store = vi.hoisted(() => ({
  readAuditData: vi.fn(async () => ({
    logs: [{ user: 'me@example.com' }, { user: 'them@example.com' }],
    settings: {},
  })),
  readUsage: vi.fn(async (_userId?: string) => [] as object[]),
  writeAuditSettings: vi.fn(async (settings: object) => settings),
}))

// The guard answers like `requirePermission`, from the project's own role map.
vi.mock('@/shared/lib/auth/authorize', () => ({
  requirePermission: vi.fn(async (_context: unknown, permission: string) => {
    if (!caller.role) throw new Error('Unauthorized')
    if (!hasDefaultPermission(caller.role, permission)) throw new Error('Forbidden')
  }),
  isAllowed: vi.fn(async (permission: string) =>
    Boolean(caller.role && hasDefaultPermission(caller.role, permission)),
  ),
}))
vi.mock('@/shared/lib/auth/server', () => ({
  requireAuthUser: vi.fn(async () => ({ userId: 'user-1', email: 'me@example.com' })),
}))
vi.mock('@/modules/ai/server', async () => ({
  ...(await import('@/modules/ai/server/http')),
  ...store,
}))

type Handler = (context: { request: Request }) => Promise<Response>
const handlers = (Route.options as unknown as { server: { handlers: Record<string, Handler> } })
  .server.handlers

const call = (method: 'GET' | 'POST', sent: object = { forceLocale: 'es' }) =>
  handlers[method]({
    request: new Request('http://localhost/api/ai/audit', {
      method,
      body: method === 'POST' ? JSON.stringify(sent) : undefined,
    }),
  })

describe('/api/ai/audit access', () => {
  beforeEach(() => vi.clearAllMocks())

  it.each([
    ['nobody signed in', null, 401],
    ['a plain user', 'user', 403],
    ['an admin', 'admin', 200],
    ['a super admin', 'super_admin', 200],
  ])('answers %s with %s to reads and writes', async (_who, role, status) => {
    caller.role = role

    expect((await call('GET')).status).toBe(status)
    expect((await call('POST')).status).toBe(status)

    const served = status === 200 ? 1 : 0
    expect(store.readAuditData).toHaveBeenCalledTimes(served)
    expect(store.writeAuditSettings).toHaveBeenCalledTimes(served)
  })

  it('writes nothing a browser made up', async () => {
    caller.role = 'admin'

    expect((await call('POST', { id: 'x', action: 'update', changes: {} })).status).toBe(400)
    expect(store.writeAuditSettings).not.toHaveBeenCalled()
  })

  it.each([
    ['admin', ['me@example.com']],
    ['super_admin', ['me@example.com', 'them@example.com']],
  ])('shows %s the questions and the use of %j', async (role, askers) => {
    caller.role = role

    const { logs } = (await (await call('GET')).json()) as { logs: Array<{ user: string }> }
    expect(logs.map((entry) => entry.user)).toEqual(askers)
    expect(store.readUsage.mock.calls).toEqual([role === 'admin' ? ['user-1'] : []])
  })
})
