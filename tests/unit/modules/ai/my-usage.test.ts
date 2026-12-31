// @vitest-environment node
import { expect, it, vi } from 'vite-plus/test'
import { getMyAiUsageFn } from '@/modules/ai/api/usage.fn'

const mocks = vi.hoisted(() => ({ readUsage: vi.fn(), requirePermission: vi.fn() }))

// Runs a server function's handler in the test process.
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    const builder = {
      validator: () => builder,
      handler: (run: (args: unknown) => unknown) => async () => run({ context: {} }),
    }
    return builder
  },
}))
vi.mock('@/modules/ai/server/usage-store', () => ({ readUsage: mocks.readUsage }))
vi.mock('@/shared/lib/auth/authorize', () => ({ requirePermission: mocks.requirePermission }))
vi.mock('@/shared/lib/auth/server', () => ({ requireAuthUser: async () => ({ userId: 'me' }) }))
vi.mock('@/shared/lib/env', () => ({ isE2E: false }))

it('reads only the use of whoever is signed in', async () => {
  mocks.readUsage.mockResolvedValue([])
  await getMyAiUsageFn({ data: undefined })

  expect(mocks.readUsage.mock.calls).toEqual([['me']])
})

it('reads nothing without permission to use the chat', async () => {
  mocks.readUsage.mockClear()
  mocks.requirePermission.mockRejectedValueOnce(new Error('Forbidden'))

  await expect(getMyAiUsageFn({ data: undefined })).rejects.toThrow('Forbidden')
  expect(mocks.readUsage).not.toHaveBeenCalled()
})
