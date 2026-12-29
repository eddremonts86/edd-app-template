import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { formatCount } from '@/shared/lib/table/query'

interface TablePageProps {
  title: React.ReactNode
  /** How many rows the list holds, beside the title. */
  count?: number
  description?: React.ReactNode
  /** The screen's own controls, in the same place on every screen. */
  actions?: React.ReactNode
  children: React.ReactNode
}

/**
 * The frame of every screen that shows a table: title and count, description, the screen's own
 * controls, then the table filling what is left of the window.
 */
export function TablePage({
  title,
  count,
  description,
  actions,
  children,
}: Readonly<TablePageProps>) {
  const { i18n } = useTranslation()

  return (
    // `data-table-page` lets the settings shell drop its own heading and take the full height.
    // On a phone there is no full height to take, so the page is capped to keep the table scrolling.
    <div
      data-table-page
      className="flex h-full min-h-0 flex-1 flex-col gap-5 max-md:max-h-dvh animate-in fade-in duration-500"
    >
      <div className="flex shrink-0 flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">
            {title}
            {count !== undefined && (
              <span className="ml-2 text-2xl font-normal text-muted-foreground">
                ({formatCount(count, i18n.language)})
              </span>
            )}
          </h1>
          {description && <p className="text-muted-foreground">{description}</p>}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 md:max-w-[60%] md:shrink-0 md:justify-end">
            {actions}
          </div>
        )}
      </div>
      {children}
    </div>
  )
}
