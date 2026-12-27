import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { VirtualTable } from '@/shared/ui/tables/VirtualTable'

// jsdom has no layout, so the real virtualizer would render no rows.
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({ index, start: 0, end: 1 })),
    getTotalSize: () => count,
    measureElement: () => undefined,
  }),
}))

describe('VirtualTable', () => {
  it('renders headers and every virtual row, and asks for the next page at the end', () => {
    const onFetchNextPage = vi.fn()

    render(
      <VirtualTable
        columns={[{ accessorKey: 'name', header: 'Name' }]}
        data={[{ name: 'Alpha' }, { name: 'Bravo' }]}
        hasNextPage
        isFetchingNextPage={false}
        onFetchNextPage={onFetchNextPage}
      />,
    )

    expect(screen.getByRole('columnheader', { name: 'Name' })).toBeTruthy()
    expect(screen.getByText('Alpha')).toBeTruthy()
    expect(screen.getByText('Bravo')).toBeTruthy()
    expect(onFetchNextPage).toHaveBeenCalled()
  })
})
