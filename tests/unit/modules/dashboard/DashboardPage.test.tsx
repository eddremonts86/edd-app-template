import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DashboardPage } from '@/modules/dashboard/components/DashboardPage'
import '@/shared/lib/i18n'

const mocks = vi.hoisted(() => ({
  myAiUsage: vi.fn(),
  notices: vi.fn(),
  account: vi.fn(),
  close: vi.fn(),
  stats: vi.fn(),
  permissions: [] as string[],
}))

vi.mock('@/modules/dashboard/api/dashboard.fn', () => ({ getDashboardStatsFn: mocks.stats }))
vi.mock('@/modules/dashboard/api/system.fn', () => ({}))
vi.mock('@/modules/dashboard/api/plan.fn', () => ({ getMyPlanFn: vi.fn() }))
vi.mock('@/modules/ai', () => ({ getMyAiUsageFn: mocks.myAiUsage, getAllAiUsageFn: vi.fn() }))
// The real blocks without the rest of the barrel, which reaches the database.
vi.mock('@/modules/settings', () => import('@/modules/settings/ui/AiUsageBlocks'))
vi.mock('@/modules/settings/ui/AiUsageChart', () => ({ default: () => null }))
vi.mock('@/modules/users', () => ({
  getMyNoticesFn: mocks.notices,
  getMyAccountFn: mocks.account,
  closeMySessionsFn: mocks.close,
  readMyNoticesFn: vi.fn(),
  useCurrentUser: () => ({
    isReady: true,
    can: (permission: string) => mocks.permissions.includes(permission),
  }),
}))

async function show(tab?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createRouter({
    routeTree: createRootRoute({ component: DashboardPage }),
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

const now = new Date().toISOString()

beforeEach(() => {
  mocks.permissions = ['ai_chat.use']
  mocks.stats.mockReset()
  mocks.close.mockReset().mockResolvedValue(undefined)
  mocks.myAiUsage.mockReset().mockResolvedValue([
    {
      day: '2026-12-29',
      providerId: 'ollama',
      questions: 2,
      promptTokens: 1200,
      completionTokens: 34,
    },
  ])
  mocks.notices.mockReset().mockResolvedValue([
    {
      id: 'n1',
      kind: 'role-changed',
      title: 'Your role has changed',
      body: 'admin',
      link: null,
      isRead: false,
      createdAt: now,
    },
  ])
  mocks.account.mockReset().mockResolvedValue({
    name: 'Ana',
    email: 'ana@example.com',
    roleKey: 'support',
    roleName: 'Support',
    provider: 'better-auth',
    sessions: [
      { id: 's1', device: 'Chrome · macOS', startedAt: now, isCurrent: true },
      { id: 's2', device: 'Safari · iPhone', startedAt: now, isCurrent: false },
    ],
  })
})
afterEach(cleanup)

describe('DashboardPage', () => {
  it('shows the reader their own AI use and asks for nothing about the app', async () => {
    mocks.permissions = ['ai_chat.use', 'users.read', 'contact_messages.read']
    await show()

    const card = (await screen.findByRole('heading', { name: 'Your AI tokens' })).closest('section')
    expect(card?.textContent).toContain('1,234')
    expect(mocks.stats).not.toHaveBeenCalled()
  })

  it('starts with the notices of someone who may not use the chat', async () => {
    mocks.permissions = []
    await show('ai')

    expect(await screen.findByText('You now have the role Administrator')).toBeTruthy()
    expect(screen.queryByRole('tab', { name: 'AI use' })).toBeNull()
    expect(mocks.myAiUsage).not.toHaveBeenCalled()
  })

  it('closes another session, never the one in use', async () => {
    await show('account')

    expect(await screen.findByText('Support')).toBeTruthy()
    const buttons = screen.getAllByRole('button', { name: /^Close the session on/ })
    expect(buttons).toHaveLength(1)
    fireEvent.click(buttons[0]!)
    await waitFor(() => expect(mocks.close).toHaveBeenCalledWith({ data: { id: 's2' } }))
  })

  it('shows a failed load as a failure', async () => {
    mocks.account.mockRejectedValue(new Error('down'))
    await show('account')

    expect((await screen.findByRole('alert')).textContent).toContain('Error loading dashboard')
  })
})
