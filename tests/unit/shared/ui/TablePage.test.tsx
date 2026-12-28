import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vite-plus/test'
import { TablePage } from '@/shared/ui/tables/TablePage'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ i18n: { language: 'en' } }),
}))

describe('TablePage', () => {
  it('puts the count beside the title, and the screen controls above the table', () => {
    render(
      <TablePage
        title="Users"
        count={5_000_000}
        description="Everyone"
        actions={<button type="button">New user</button>}
      >
        <table />
      </TablePage>,
    )

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Users(10,000+)')
    expect(screen.getByText('Everyone')).toBeTruthy()
    expect(screen.getByRole('button').compareDocumentPosition(screen.getByRole('table'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })
})
