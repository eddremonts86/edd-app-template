import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { SystemFailure, ServiceHealth } from '@/modules/dashboard/model/system'
import type { DashboardStats } from '@/modules/dashboard/api/dashboard.fn'
import { dashboardKeys } from '@/modules/dashboard/api/dashboard.queries'
import { SystemInfoPage } from '@/modules/dashboard/components/SystemInfoPage'
import '@/shared/lib/i18n'

const mocks = vi.hoisted(() => ({
  stats: vi.fn(),
  markRead: vi.fn(),
  health: vi.fn(),
  failures: vi.fn(),
  permissions: [] as string[],
}))

vi.mock('@/modules/dashboard/api/dashboard.fn', () => ({ getDashboardStatsFn: mocks.stats }))
vi.mock('@/modules/dashboard/api/system.fn', () => ({
  getSystemHealthFn: mocks.health,
  getSystemFailuresFn: mocks.failures,
}))
vi.mock('@/modules/dashboard/api/plan.fn', () => ({ getMyPlanFn: vi.fn() }))
vi.mock('@/modules/ai', () => ({ getMyAiUsageFn: vi.fn(), getAllAiUsageFn: vi.fn(async () => []) }))
// The real blocks without the rest of the barrel, which reaches the database.
vi.mock('@/modules/settings', () => import('@/modules/settings/ui/AiUsageBlocks'))
vi.mock('@/modules/settings/ui/AiUsageChart', () => ({ default: () => null }))
vi.mock('@/modules/contact-messages', () => ({
  contactMessageKeys: { all: ['contact-messages'] },
  setContactMessageStatusFn: mocks.markRead,
}))
vi.mock('@/modules/users', () => ({
  getMyAccountFn: vi.fn(),
  getMyNoticesFn: vi.fn(),
  useCurrentUser: () => ({
    isReady: true,
    can: (permission: string) => mocks.permissions.includes(permission),
  }),
}))
vi.mock('@/modules/dashboard/components/widgets/AccountTrendChart', () => ({
  default: ({ label }: { label: string }) => <div role="img" aria-label={label} />,
}))

const stats = (): DashboardStats => ({
  asOf: new Date().toISOString(),
  users: {
    total: 9,
    newThisWeek: 1,
    newLastWeek: 4,
    newByDay: [1, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0],
    byRole: { super_admin: 1, admin: 2, user: 4, other: 2 },
    byProvider: { 'better-auth': 9, clerk: 0, local: 0 },
  },
  contactMessages: {
    total: 20,
    unread: 12,
    newThisWeek: 3,
    unreadByType: { saas: 12 },
    oldestUnread: [
      {
        id: 'm1',
        email: 'fran@example.com',
        projectType: 'saas',
        message: 'Hello',
        createdAt: new Date(Date.now() - 3.5 * 86_400_000).toISOString(),
      },
    ],
  },
  sessions: { active: 1 },
  recentSignups: [],
})

const services: ServiceHealth[] = [
  { kind: 'database', state: 'ok', latencyMs: 4 },
  { kind: 'migrations', state: 'warning', pending: ['module:ai/001_ai-usage.sql'] },
  { kind: 'ai', name: 'OpenAI', state: 'off' },
]
const failure: SystemFailure = {
  source: 'getThingsFn',
  message: 'connection refused',
  occurrences: 3,
  firstSeenAt: new Date().toISOString(),
  lastSeenAt: new Date().toISOString(),
}

let client: QueryClient

async function show(tab?: string) {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createRouter({
    routeTree: createRootRoute({ component: SystemInfoPage }),
    history: createMemoryHistory({ initialEntries: [tab ? `/?tab=${tab}` : '/'] }),
  })
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
  })
}

beforeEach(() => {
  mocks.permissions = ['users.read', 'contact_messages.read', 'contact_messages.update']
  mocks.health
    .mockReset()
    .mockImplementation(async () => ({ asOf: new Date().toISOString(), services }))
  mocks.failures.mockReset().mockResolvedValue([failure])
  mocks.stats.mockReset().mockImplementation(async () => stats())
  mocks.markRead.mockReset().mockResolvedValue({})
})
afterEach(cleanup)

describe('SystemInfoPage', () => {
  it('shows a failed load as a failure, never as zeros, and retries', async () => {
    mocks.stats.mockRejectedValueOnce(new Error('down'))
    await show('activity')

    expect((await screen.findByRole('alert')).textContent).toContain('Error loading dashboard')
    expect(document.body.textContent).not.toMatch(/\b0\b/)

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Unread messages' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('keeps the last numbers and says they are old when a refresh fails', async () => {
    await show('activity')
    await screen.findByRole('heading', { name: 'Unread messages' })

    mocks.stats.mockRejectedValue(new Error('down'))
    await act(() => client.refetchQueries({ queryKey: dashboardKeys.all }))

    expect((await screen.findByRole('alert')).textContent).toContain('Could not refresh')
    expect(screen.getByRole('heading', { name: 'Unread messages' })).toBeTruthy()
  })

  it('says "fewer" when fewer accounts were created than the week before', async () => {
    await show('people')

    expect(
      await screen.findByRole('img', {
        name: /1 new account in the last 7 days, 3 fewer than in the 7 days before/,
      }),
    ).toBeTruthy()
  })

  it('counts an undeclared role as "Other"', async () => {
    await show('people')

    const role = await screen.findByText('Other')
    expect(role.parentElement?.textContent).toContain('2 (22%)')
  })

  it('says what needs attention, and does not count what the app is not using', async () => {
    await show()

    expect(await screen.findByText(/1 pending: module:ai\/001_ai-usage.sql/)).toBeTruthy()
    expect(screen.getByText('connection refused')).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Status/ }).textContent).toBe('Status1')
    expect(screen.getByRole('tab', { name: /Errors/ }).textContent).toBe('Errors1')
  })

  it('offers only the tabs whose numbers the reader may see', async () => {
    mocks.permissions = []
    await show('people')

    expect(await screen.findByRole('heading', { name: 'Services' })).toBeTruthy()
    expect(screen.queryByRole('tab', { name: 'People' })).toBeNull()
    expect(screen.queryByRole('tab', { name: 'Messages and AI' })).toBeNull()
    expect(mocks.stats).not.toHaveBeenCalled()
  })

  it('marks a message as read from its row and loads the numbers again', async () => {
    await show('activity')

    fireEvent.click(
      await screen.findByRole('button', { name: 'Mark as read: message from fran@example.com' }),
    )

    await waitFor(() =>
      expect(mocks.markRead).toHaveBeenCalledWith({ data: { id: 'm1', status: 'read' } }),
    )
    await waitFor(() => expect(mocks.stats).toHaveBeenCalledTimes(2))
    expect(document.activeElement?.textContent).toBe('Unread messages')
  })
})
