import { getTableName } from 'drizzle-orm'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { deleteUserFn, syncAuthenticatedUserFn, updateUserFn } from '@/modules/users/api/users.fn'
import { getBetterAuthSecret } from '@/shared/lib/auth/config'

const state = vi.hoisted(() => ({
  session: {} as Record<string, unknown>,
  /** What each `select` finds, in the order they are made. */
  found: [] as Array<Array<Record<string, unknown>>>,
  writes: [] as Array<[string, string]>,
  /** What each person can do in the end, and what the role being handed out gives. */
  held: {} as Record<string, string[]>,
  rolePermissions: [] as string[],
}))

vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    const builder = {
      validator: () => builder,
      handler:
        (run: (args: unknown) => unknown) =>
        async (input?: { data?: unknown }): Promise<unknown> =>
          run({ data: input?.data, context: {} }),
    }
    return builder
  },
}))
vi.mock('@/shared/lib/auth/server', () => ({ requireAuthUser: async () => state.session }))
vi.mock('@/shared/lib/auth/authorize', () => ({
  requirePermission: vi.fn(async () => undefined),
  listPermissions: vi.fn(async () => state.rolePermissions),
  listUserPermissions: vi.fn(async (id: string) => state.held[id] ?? []),
}))
vi.mock('@/modules/users/api/current-user.server', async (actual) => ({
  ...(await actual<typeof import('@/modules/users/api/current-user.server')>()),
  getCurrentAppUser: async () => ({ id: 'me', roleKey: 'admin' }),
}))
vi.mock('@/shared/lib/db/load', () => {
  const rows = () => {
    const next = state.found.shift() ?? []
    return Object.assign(Promise.resolve(next), { limit: async () => next })
  }
  const write = (kind: string) => (table: Parameters<typeof getTableName>[0]) => {
    state.writes.push([kind, getTableName(table)])
    const done = Object.assign(Promise.resolve(), {
      returning: async () => [{ createdAt: new Date(), updatedAt: new Date() }],
    })
    return { where: () => done, set: () => ({ where: () => done }), values: () => done }
  }
  const db = {
    select: () => ({ from: () => ({ where: rows }) }),
    insert: write('insert'),
    update: write('update'),
    delete: write('delete'),
    transaction: async (run: (tx: unknown) => unknown): Promise<unknown> => run(db),
  }
  return { loadDb: async () => db }
})

const profile = {
  id: 'p1',
  role: 'super_admin',
  email: 'boss@example.com',
  authUserId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
}
const signUpAs = (emailVerified: boolean, found: Record<string, unknown> = profile) => {
  state.session = {
    provider: 'better-auth',
    userId: 'auth-new',
    email: 'boss@example.com',
    emailVerified,
  }
  // Nothing under this login, then the profile under its address.
  state.found = [[], [found], []]
}
const sync = () => syncAuthenticatedUserFn({ data: { name: 'Sam' } })

describe('account safety', () => {
  beforeEach(() => {
    state.writes = []
    state.found = []
    state.held = { me: ['users.read', 'users.update'] }
    state.rolePermissions = []
    state.session = { provider: 'better-auth', userId: 'auth-admin' }
    vi.unstubAllEnvs()
  })

  it.each([
    ['carries a role', profile],
    ['is in use', { ...profile, role: 'user', authUserId: 'clerk-boss' }],
  ])('keeps a profile that %s from an unproven address', async (_why, found) => {
    signUpAs(false, found)

    await expect(sync()).rejects.toThrow('Confirm your email')
    expect(state.writes).toEqual([])
  })

  it('links an unused plain profile without proof, as it grants nothing', async () => {
    signUpAs(false, { ...profile, role: 'user' })

    await expect(sync()).resolves.toMatchObject({ roleKey: 'user' })
  })

  it('keeps a plain profile that was given a permission of its own', async () => {
    signUpAs(false, { ...profile, role: 'user' })
    state.found[2] = [{ allowed: true }]

    await expect(sync()).rejects.toThrow('Confirm your email')
  })

  it('refuses to hand out a role that can do more than the actor', async () => {
    state.rolePermissions = ['users.read', 'users.delete']
    // The person, then the name of the role.
    state.found = [[{ role: 'user', authUserId: null }], [{ name: 'Support' }]]

    await expect(updateUserFn({ data: { id: 'p2', data: { roleKey: 'role-s' } } })).rejects.toThrow(
      'assign this role',
    )
    expect(state.writes).toEqual([])
  })

  it('refuses a change to somebody who can do more than the actor', async () => {
    state.held.p2 = ['users.read', 'users.export']
    state.found = [[{ role: 'user', authUserId: null }]]

    await expect(updateUserFn({ data: { id: 'p2', data: { name: 'New' } } })).rejects.toThrow(
      'change this user',
    )
    expect(state.writes).toEqual([])
  })

  it('links the profile once the address is proven', async () => {
    signUpAs(true)

    await expect(sync()).resolves.toMatchObject({ roleKey: 'super_admin' })
    expect(state.writes).toEqual([['update', 'users']])
  })

  it.each([{ password: 'Secr3t!pass' }, { email: 'mine@example.com' }])(
    'refuses an admin who sends %o for another admin',
    async (change) => {
      state.held.p2 = state.held.me!
      state.found = [[{ role: 'admin', email: 'peer@example.com', authUserId: 'auth-peer' }]]

      await expect(updateUserFn({ data: { id: 'p2', data: change } })).rejects.toThrow(
        'how this user signs in',
      )
      expect(state.writes).toEqual([])
    },
  )

  it('ends the login and its sessions with the profile', async () => {
    state.found = [[{ role: 'user', email: 'gone@example.com', authUserId: 'auth-gone' }]]

    await deleteUserFn({ data: 'p3' })

    expect(state.writes).toEqual([
      ['delete', 'auth_users'],
      ['delete', 'users'],
    ])
  })

  it.each([
    '',
    'dev-only-better-auth-secret-change-me-1234567890',
    'change-me-use-openssl-rand-base64-32',
    'change_me_generate_with_openssl',
  ])('does not run in production on the secret "%s"', (secret) => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('BETTER_AUTH_SECRET', secret)

    expect(() => getBetterAuthSecret()).toThrow('BETTER_AUTH_SECRET')
  })
})
