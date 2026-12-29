// @vitest-environment node
import { getTableName } from 'drizzle-orm'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import {
  createRoleFn,
  deleteRoleFn,
  getAccessFn,
  getPersonAccessFn,
  savePersonAccessFn,
  saveRoleFn,
} from '@/modules/users/api/access.fn'

type Row = Record<string, unknown>
const state = vi.hoisted(() => ({
  superAdmin: true,
  granted: {} as Record<string, string[]>,
  /** What each `select` finds, in the order they are made. */
  found: [] as Row[][],
  written: [] as Array<[string, string, unknown?]>,
}))

// Runs a server function's validator and handler in the test process.
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    let schema: { parse: (value: unknown) => unknown } | undefined
    const builder = {
      validator: (next: typeof schema) => {
        schema = next
        return builder
      },
      handler: (run: (args: unknown) => unknown) => {
        const own = schema
        return async (input?: { data?: unknown }) => run({ data: own?.parse(input?.data) })
      },
    }
    return builder
  },
}))
vi.mock('@/shared/lib/auth/authorize', () => ({
  requireSuperAdmin: async () => {
    if (!state.superAdmin) throw new Error('Forbidden')
  },
  listPermissions: async (role: string) => state.granted[role] ?? [],
}))
vi.mock('@/shared/lib/auth/server', () => ({
  requireAuthUser: async () => ({ email: 'boss@example.com', userId: '1' }),
}))
vi.mock('@/shared/lib/db/load', () => {
  type Table = Parameters<typeof getTableName>[0]
  const done = (rows: Row[] = []) =>
    Object.assign(Promise.resolve(rows), {
      returning: async () => rows,
      limit: async () => rows,
      onConflictDoNothing: async () => rows,
      onConflictDoUpdate: async () => rows,
    })
  const write = (kind: string, table: Table, value?: unknown) =>
    void state.written.push([kind, getTableName(table), value])
  const db = {
    select: () => ({ from: () => ({ where: () => done(state.found.shift()) }) }),
    insert: (table: Table) => ({
      values: (value: unknown) => {
        write('insert', table, value)
        return done()
      },
    }),
    update: (table: Table) => ({
      set: (value: unknown) => {
        write('update', table, value)
        return { where: () => done([{ name: 'Ana' }]) }
      },
    }),
    delete: (table: Table) => {
      write('delete', table)
      return { where: () => done() }
    },
    transaction: async (run: (tx: unknown) => unknown): Promise<unknown> => run(db),
  }
  return { loadDb: async () => db }
})

const did = () => state.written.map(([kind, table]) => `${kind} ${table}`)
const history = () =>
  state.written.filter(([, table]) => table === 'permission_changes').flatMap(([, , rows]) => rows)

describe('roles and exceptions', () => {
  beforeEach(() => {
    state.superAdmin = true
    state.granted = {}
    state.found = []
    state.written = []
  })

  it.each([
    ['see access', () => getAccessFn()],
    ['see a person', () => getPersonAccessFn({ data: 'p1' })],
    ['create a role', () => createRoleFn({ data: { name: 'X', from: ['admin'] } })],
    ['change a role', () => saveRoleFn({ data: { key: 'admin', changes: [] } })],
    ['delete a role', () => deleteRoleFn({ data: { key: 'role-x', moveTo: 'user' } })],
    [
      'set exceptions',
      () =>
        savePersonAccessFn({
          data: { id: 'p1', roleKey: 'user', exceptions: { 'users.read': true } },
        }),
    ],
  ])('lets only a super admin %s', async (_name, call) => {
    state.superAdmin = false

    await expect(call()).rejects.toThrow('Forbidden')
    expect(state.written).toEqual([])
  })

  it('starts a role with everything its base roles can do together, once each', async () => {
    state.granted = {
      user: ['ai_chat.use', 'billing.read'],
      admin: ['ai_chat.use', 'users.read'],
    }

    const { key } = await createRoleFn({ data: { name: ' Support ', from: ['user', 'admin'] } })

    const grants = state.written.find(([, table]) => table === 'role_permissions')?.[2]
    expect(grants).toEqual(
      ['ai_chat.use', 'billing.read', 'users.read'].map((permissionId) => ({
        role: key,
        permissionId,
        allowed: true,
      })),
    )
    expect(history()).toEqual([
      expect.objectContaining({
        action: 'role_created',
        roleName: 'Support',
        changedBy: 'boss@example.com',
      }),
    ])
  })

  it.each([
    ['a taken name', { name: 'Support', from: [] }, 'role_name_taken'],
    ['the name of a built-in role', { name: 'Admin', from: [] }, 'role_name_taken'],
    ['super admin as its base', { name: 'Boss', from: ['super_admin'] }, 'Unknown role'],
  ])('refuses a role with %s', async (_why, data, message) => {
    state.found = [[{ key: 'role-other' }]]

    await expect(createRoleFn({ data })).rejects.toThrow(message)
    expect(state.written).toEqual([])
  })

  it('stores what differs from the default, drops what does not, and records both', async () => {
    state.granted = { user: [], admin: [] }
    const change = (key: string, permission: string, allowed: boolean) =>
      saveRoleFn({ data: { key, changes: [{ permission, allowed }] } })

    await expect(change('user', 'users.read', true)).resolves.toEqual({ saved: 1 })
    expect(did()).toEqual([
      'insert permissions',
      'insert role_permissions',
      'insert permission_changes',
    ])

    state.written = []
    // The module's default for an admin: no row needed.
    await change('admin', 'users.read', true)
    expect(did()).toContain('delete role_permissions')

    state.written = []
    await expect(change('user', 'users.create', false)).resolves.toEqual({ saved: 0 })
    expect(state.written).toEqual([])
  })

  it.each([
    { key: 'super_admin', changes: [{ permission: 'users.read', allowed: false }] },
    { key: 'user', changes: [{ permission: 'database.admin', allowed: true }] },
  ])('rejects %o', async (data) => {
    await expect(saveRoleFn({ data })).rejects.toThrow()
    expect(state.written).toEqual([])
  })

  it('moves the people of a deleted role, and says so of each', async () => {
    state.found = [[{ name: 'Support' }]]

    await deleteRoleFn({ data: { key: 'role-support', moveTo: 'user' } })

    expect(did()).toEqual([
      'update users',
      'insert notifications',
      'update auth_users',
      'delete role_permissions',
      'delete roles',
      'insert permission_changes',
    ])
    expect(history()).toEqual([
      expect.objectContaining({
        action: 'role_assigned',
        userName: 'Ana',
        previousRole: 'Support',
      }),
      expect.objectContaining({ action: 'role_deleted', roleName: 'Support' }),
    ])
  })

  it.each([
    ['a built-in role', 'admin', 'user'],
    ['a role into super admin', 'role-x', 'super_admin'],
  ])('refuses to delete %s', async (_what, key, moveTo) => {
    await expect(deleteRoleFn({ data: { key, moveTo } })).rejects.toThrow()
    expect(state.written).toEqual([])
  })

  it('adds, removes and gives back single permissions of one person', async () => {
    state.found = [
      [{ id: 'p1', name: 'Ana', role: 'admin', provider: 'local', authUserId: null }],
      [
        { permissionId: 'users.export', allowed: false },
        { permissionId: 'users.create', allowed: false },
      ],
    ]

    await savePersonAccessFn({
      data: {
        id: 'p1',
        roleKey: 'admin',
        exceptions: { 'users.export': false, 'users.delete': true },
      },
    })

    // `users.export` was already so.
    expect(history()).toEqual([
      expect.objectContaining({ userName: 'Ana', permissionId: 'users.delete', allowed: true }),
      expect.objectContaining({ userName: 'Ana', permissionId: 'users.create', allowed: null }),
    ])
    expect(did()).not.toContain('update users')
  })

  it('leaves nothing to add or remove on somebody who becomes super admin', async () => {
    state.found = [
      [{ id: 'p1', name: 'Ana', role: 'user', provider: 'local', authUserId: null }],
      [{ permissionId: 'users.read', allowed: true }],
    ]

    await savePersonAccessFn({
      data: { id: 'p1', roleKey: 'super_admin', exceptions: { 'users.create': false } },
    })

    expect(did()).toEqual([
      'update users',
      'insert notifications',
      'delete user_permissions',
      'insert permission_changes',
    ])
  })

  it('refuses to demote the last super admin', async () => {
    state.found = [[{ id: 'p1', name: 'Boss', role: 'super_admin' }], [{ id: 'p1' }]]

    await expect(
      savePersonAccessFn({ data: { id: 'p1', roleKey: 'user', exceptions: {} } }),
    ).rejects.toThrow('last super admin')
    expect(state.written).toEqual([])
  })
})
