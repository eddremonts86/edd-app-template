import type { ComponentProps, ReactNode } from 'react'
import { PageHeader } from '../PageHeader'

/**
 * The frame of every screen that shows a table: the page header, then the table filling what is
 * left of the window. With `section`, a table inside a tab of a page that has its own header.
 */
export function TablePage({
  children,
  ...header
}: Readonly<ComponentProps<typeof PageHeader> & { children: ReactNode }>) {
  return (
    // `data-table-page` lets the settings shell take the full height.
    // On a phone there is no full height to take, so the page is capped to keep the table scrolling.
    <div
      data-table-page
      className="flex h-full min-h-0 flex-1 flex-col gap-6 max-md:max-h-dvh animate-in fade-in duration-500"
    >
      <PageHeader {...header} />
      {children}
    </div>
  )
}
