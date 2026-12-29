import { execFileSync } from 'node:child_process'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vite-plus/test'
import { PageHeader } from '@/shared/ui/PageHeader'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ i18n: { language: 'en' } }),
}))

describe('PageHeader', () => {
  it('titles a page, and one level down a part of it', () => {
    render(
      <>
        <PageHeader title="Database" description="Connections" />
        <PageHeader section title="Profiles" count={3} />
      </>,
    )
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Database')
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Profiles(3)')
  })

  it('is the only page title in the dashboard modules', () => {
    // Public pages and sign-in have a design of their own.
    const files = execFileSync('git', [
      'grep',
      '-l',
      '--untracked',
      '<h1',
      '--',
      'src/modules/*.tsx',
    ])
      .toString()
      .split('\n')
      .filter((file) => file && !/^src\/modules\/(landing|auth)\//.test(file))
    expect(files).toEqual([])
  })
})
