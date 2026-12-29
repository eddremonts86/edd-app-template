import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vite-plus/test'
import { getDashboardPageTitle } from '@/modules/core/navigation'

const t = ((key: string) => key) as unknown as TFunction

describe('breadcrumb title', () => {
  it('names a page that only an admin sees in the sidebar', () => {
    expect(getDashboardPageTitle('/dashboard/contact-messages', t)).toBe(
      'sidebar.main.contactMessages',
    )
  })
})
