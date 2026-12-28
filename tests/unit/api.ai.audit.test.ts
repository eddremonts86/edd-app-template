import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { Route } from '@/routes/api/ai/audit'
import { hasPermissionForRole } from '@/shared/lib/auth/permission-map'

const caller = vi.hoisted(() => ({ role: null as string | null }))
const store = vi.hoisted(() => ({
  readAuditData: vi.fn(async () => ({ logs: [], settings: {} })),
  writeAuditSettings: vi.fn(async (settings: object) => settings),
}))

// The guard answers like `requirePermission`, from the project's own role map.
vi.mock('@/shared/lib/auth/authorize', () => ({
  requirePermission: vi.fn(async (_context: unknown, permission: string) => {
    if (!caller.role) throw new Error('Unauthorized')
    if (!hasPermissionForRole(caller.role, permission)) throw new Error('Forbidden')
  }),
}))
vi.mock('@/modules/ai/server', async () => ({
  ...(await import('@/modules/ai/server/http')),
  ...store,
}))

type Handler = (context: { request: Request }) => Promise<Response>
const handlers = (Route.options as unknown as { server: { handlers: Record<string, Handler> } })
  .server.handlers

const call = (method: 'GET' | 'POST') =>
  handlers[method]({
    request: new Request('http://localhost/api/ai/audit', {
      method,
      body: method === 'POST' ? JSON.stringify({ forceLocale: 'es' }) : undefined,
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
})
