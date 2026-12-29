import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vite-plus/test'
import '@/shared/lib/i18n'
import { ContactMessagesPage } from '@/modules/contact-messages/components/ContactMessagesPage'
import { contactMessagesSearchSchema } from '@/modules/contact-messages/model/table-search'
import { folderOf, type MessageStatus } from '@/modules/contact-messages/model/types'
import { shortWhen } from '@/modules/contact-messages/model/when'

type Query = { filters: Record<string, string>; limit: number }
const server = vi.hoisted(() => ({
  rows: [] as Array<{ id: string; email: string; status: string }>,
  may: new Set<string>(),
  save: vi.fn(),
}))

vi.mock('@/modules/users', () => ({
  useCurrentUser: () => ({ can: (permission: string) => server.may.has(permission) }),
}))
vi.mock('@/modules/contact-messages/api/contact-messages.fn', () => ({
  createContactMessageFn: vi.fn(),
  getInboxNotificationsFn: vi.fn(),
  markNotificationsReadFn: vi.fn(),
  setContactMessageStatusFn: server.save,
  getContactMessagesFn: async ({ data }: { data: Query }) => {
    const all = server.rows.map((row, index) => ({
      ...row,
      folder: folderOf(row.status as MessageStatus),
      projectType: 'saas',
      message: `Text of ${row.id}`,
      createdAt: `2026-01-0${index + 1}T10:00:00.000Z`,
      updatedAt: '2026-01-01T10:00:00.000Z',
      _sort: { createdAt: `${index}` },
    }))
    const found = all.filter((row) =>
      Object.entries(data.filters).every(([key, value]) => row[key as 'status'] === value),
    )
    return {
      data: [...found].reverse().slice(0, data.limit),
      totalCount: found.length,
      unreadCount: all.filter((row) => row.status === 'new').length,
    }
  },
}))

beforeEach(() => {
  server.rows = [
    { id: 'old', email: 'old@example.com', status: 'archived' },
    { id: 'ana', email: 'ana@example.com', status: 'read' },
    { id: 'bo', email: 'bo@example.com', status: 'new' },
  ]
  server.may = new Set(['contact_messages.update', 'contact_messages.export'])
  server.save.mockReset().mockImplementation(async ({ data }) => {
    server.rows = server.rows.map((row) => (row.id === data.id ? { ...row, ...data } : row))
  })
})

async function openInbox(url = '/') {
  const root = createRootRoute()
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({
        getParentRoute: () => root,
        path: '/',
        validateSearch: contactMessagesSearchSchema,
        component: ContactMessagesPage,
      }),
    ]),
    history: createMemoryHistory({ initialEntries: [url] }),
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router as never} />
      </QueryClientProvider>,
    )
  })
  return router
}
const list = () => within(screen.getByRole('region', { name: 'Message list' }))
const reading = () => within(screen.getByRole('region', { name: 'Open message' }))

it('leaves archived messages out of the inbox and finds them in their folder', async () => {
  await openInbox()
  await list().findByText('bo@example.com')
  expect(list().getByText('ana@example.com')).toBeTruthy()
  expect(list().queryByText('old@example.com')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: /^Archived/ }))
  await list().findByText('old@example.com')
  expect(list().queryByText('ana@example.com')).toBeNull()
})

it('opening an unread message marks it read and keeps it open once it leaves the list', async () => {
  await openInbox('/?status=new')
  fireEvent.click(await list().findByText('bo@example.com'))

  await waitFor(() =>
    expect(server.save).toHaveBeenCalledWith({ data: { id: 'bo', status: 'read' } }),
  )
  await waitFor(() => expect(list().queryByText('bo@example.com')).toBeNull())
  expect(reading().getByText('Text of bo')).toBeTruthy()

  // The row is gone from the list, and it can still be archived.
  fireEvent.click(reading().getByRole('button', { name: 'Archive' }))
  await waitFor(() =>
    expect(server.save).toHaveBeenLastCalledWith({ data: { id: 'bo', status: 'archived' } }),
  )
})

it('changes nothing for somebody who may only read', async () => {
  server.may = new Set()
  await openInbox()
  fireEvent.click(await list().findByText('bo@example.com'))

  expect(await reading().findByText('Text of bo')).toBeTruthy()
  expect(reading().queryByRole('button', { name: 'Archive' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Export' })).toBeNull()
  expect(server.save).not.toHaveBeenCalled()
})

it('going back closes the message and stays in the inbox', async () => {
  const router = await openInbox()
  fireEvent.click(await list().findByText('ana@example.com'))
  await reading().findByText('Text of ana')

  await act(async () => router.history.back())
  await waitFor(() => expect(reading().queryByText('Text of ana')).toBeNull())
  expect(list().getByText('ana@example.com')).toBeTruthy()
})

it('writes when a message arrived as short as it can', () => {
  const now = new Date(2026, 11, 29, 12)
  const at = (...date: [number, number, number, number]) =>
    shortWhen(new Date(...date).toISOString(), 'en-GB', now)
  expect(at(2026, 11, 29, 9)).toBe('9:00')
  expect(at(2026, 11, 28, 23)).toBe('Mon')
  expect(at(2026, 11, 1, 9)).toBe('1 Dec')
  expect(at(2025, 11, 1, 9)).toBe('1 Dec 2025')
})
