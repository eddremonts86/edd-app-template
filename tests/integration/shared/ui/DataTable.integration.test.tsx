import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { fakeServer, people, renderTable } from '../../../unit/shared/ui/table-harness'
import { viewport } from '../../../unit/shared/ui/virtualizer-mock'

vi.mock('@tanstack/react-virtual', async () =>
  (await import('../../../unit/shared/ui/virtualizer-mock')).virtualizerMock(),
)
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}))

beforeEach(() => {
  viewport.rows = 10
  Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true })
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

describe('DataTable against a paged server', () => {
  it('asks for one page at a time and rolls back a delete the server refuses', async () => {
    const server = fakeServer(people(500))
    let refuse!: (error: Error) => void
    const remove = vi.fn(
      () =>
        new Promise((_resolve, reject) => {
          refuse = reject
        }),
    )
    const { collection } = renderTable({ server }, {}, remove)
    await waitFor(() => expect(screen.getByTestId('table-count').textContent).toBe('30 / 500'))

    // The row count and the first page; never the whole list.
    expect(server.fetchPage.mock.calls.every(([query]) => query.limit <= 31)).toBe(true)

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'person 4' } })
    await waitFor(() => expect(screen.getByTestId('table-count').textContent).toBe('30 / 100'), {
      timeout: 3000,
    })
    expect(server.fetchPage.mock.calls.at(-1)?.[0].search).toBe('person 4')

    // Gone at once, while the server has not answered yet.
    const deletion = collection.delete('400')
    await waitFor(() => expect(screen.queryByText('Person 400')).toBeNull())
    expect(screen.getByText('Person 401')).toBeTruthy()

    refuse(new Error('forbidden'))
    await expect(deletion.isPersisted.promise).rejects.toThrow('forbidden')
    await waitFor(() => expect(screen.getByText('Person 400')).toBeTruthy())
  })
})
