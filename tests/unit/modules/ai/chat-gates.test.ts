// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { chatActionSchema } from '@/modules/ai/api/chat-actions.fn'
import { fetchDynamicContext, injectDynamicContext } from '@/modules/ai/rag/context'
import { permissionCatalogue } from '@/modules/core/permissions'

const { granted, query } = vi.hoisted(() => ({ granted: new Set<string>(), query: vi.fn() }))

vi.mock('@/shared/lib/auth/authorize', () => ({
  isAllowed: vi.fn(async (permission: string) => granted.has(permission)),
  requirePermission: vi.fn(),
}))
vi.mock('@/shared/lib/auth/server', () => ({ requireAuthUser: vi.fn() }))
vi.mock('@/shared/lib/db/index', () => ({
  getDb: () => ({
    select: () => ({
      from: () => {
        query()
        const rows = [{ id: 'u1', name: 'Ana', email: 'ana@example.test', role: 'user' }]
        const chain = { limit: async () => rows, orderBy: () => chain }
        return chain
      },
    }),
    $count: async () => 1,
  }),
}))

beforeEach(() => {
  granted.clear()
  query.mockClear()
})

describe('what the chat may read', () => {
  it('needs the permission and its chat switch', async () => {
    for (const held of ['users.read', 'chat:users.read']) {
      granted.clear()
      granted.add(held)
      expect(await fetchDynamicContext(['users'])).toContain('does not have permission')
    }
    expect(query).not.toHaveBeenCalled()

    granted.add('users.read')
    const used: string[] = []
    expect(await fetchDynamicContext(['users'], used)).toContain('"id":"u1"')
    expect(used).toEqual(['users.read'])
  })

  it('starts with contact messages switched off for every role', () => {
    expect(permissionCatalogue.get('chat:contact_messages.read')).toEqual([])
  })
})

describe('what the chat may do', () => {
  it('offers an action only when both gates are open', async () => {
    granted.add('users.create')
    const refused = await injectDynamicContext('create a user')
    expect(refused).toContain('[ACTION NOT ALLOWED]')
    expect(refused).not.toContain('create_user')

    granted.add('chat:users.create')
    expect(await injectDynamicContext('create a user')).toContain('create_user')
  })

  it('drops a role or a password the model adds', () => {
    const parsed = chatActionSchema.parse({
      type: 'create_user',
      data: { name: 'Ana', email: 'ana@example.test', role: 'super_admin', password: 'x' },
    })

    expect(parsed).toEqual({
      type: 'create_user',
      data: { name: 'Ana', email: 'ana@example.test' },
    })
  })
})
