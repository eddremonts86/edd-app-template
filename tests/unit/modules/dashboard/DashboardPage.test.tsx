import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { DashboardStats } from '@/modules/dashboard/api/dashboard.fn'
import { dashboardKeys } from '@/modules/dashboard/api/dashboard.queries'
import { DashboardPage } from '@/modules/dashboard/components/DashboardPage'
import '@/shared/lib/i18n'

const mocks = vi.hoisted(() => ({
  stats: vi.fn(),
  markRead: vi.fn(),
  permissions: ['users.read', 'contact_messages.read', 'contact_messages.update'],
}))

vi.mock('@/modules/dashboard/api/dashboard.fn', () => ({ getDashboardStatsFn: mocks.stats }))
vi.mock('@/modules/contact-messages', () => ({
  contactMessageKeys: { all: ['contact-messages'] },
  markContactMessageReadFn: mocks.markRead,
}))
vi.mock('@/modules/users', () => ({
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

let client: QueryClient

async function show() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createRouter({
    routeTree: createRootRoute({ component: DashboardPage }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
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
  mocks.stats.mockReset().mockImplementation(async () => stats())
  mocks.markRead.mockReset().mockResolvedValue({})
})
afterEach(cleanup)

describe('DashboardPage', () => {
  it('shows a failed load as a failure, never as zeros, and retries', async () => {
    mocks.stats.mockRejectedValueOnce(new Error('down'))
    await show()

    expect((await screen.findByRole('alert')).textContent).toContain('Error loading dashboard')
    expect(document.body.textContent).not.toMatch(/\b0\b/)

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Unread messages' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('keeps the last numbers and says they are old when a refresh fails', async () => {
    await show()
    await screen.findByRole('heading', { name: 'Unread messages' })

    mocks.stats.mockRejectedValue(new Error('down'))
    await act(() => client.refetchQueries({ queryKey: dashboardKeys.all }))

    expect((await screen.findByRole('alert')).textContent).toContain('Could not refresh')
    expect(screen.getByRole('heading', { name: 'Unread messages' })).toBeTruthy()
  })

  it('says "fewer" when fewer accounts were created than the week before', async () => {
    await show()

    expect(
      await screen.findByText(
        /1 new account in the last 7 days, 3 fewer than in the 7 days before/,
      ),
    ).toBeTruthy()
  })

  it('counts an undeclared role as "Other"', async () => {
    await show()

    const role = await screen.findByText('Other')
    expect(role.parentElement?.textContent).toContain('2 (22%)')
  })

  it('leaves out what the server withheld', async () => {
    mocks.stats.mockResolvedValue({ ...stats(), users: null, sessions: null })
    await show()

    await screen.findByRole('heading', { name: 'Unread messages' })
    expect(screen.queryByRole('heading', { name: 'New accounts' })).toBeNull()
    expect(document.body.textContent).not.toContain('new account')
  })

  it('explains an empty page to someone without permissions', async () => {
    mocks.stats.mockResolvedValue({
      ...stats(),
      users: null,
      sessions: null,
      contactMessages: null,
    })
    await show()

    expect(await screen.findByText('No numbers for your role')).toBeTruthy()
  })

  it('marks a message as read from its row and loads the numbers again', async () => {
    await show()

    fireEvent.click(
      await screen.findByRole('button', { name: 'Mark as read: message from fran@example.com' }),
    )

    await waitFor(() =>
      expect(mocks.markRead).toHaveBeenCalledWith({ data: { id: 'm1', read: true } }),
    )
    await waitFor(() => expect(mocks.stats).toHaveBeenCalledTimes(2))
    expect(document.activeElement?.textContent).toBe('Unread messages')
  })
})
