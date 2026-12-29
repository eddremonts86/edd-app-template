import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatCount } from '@/shared/lib/table/query'
import { cn } from '@/shared/lib/utils'

interface PageHeaderProps {
  /** For a page, the name its menu entry has. */
  title: ReactNode
  /** How many rows the list below holds, beside the title. */
  count?: number
  description?: ReactNode
  actions?: ReactNode
  /** A part of a page: the same header one level down. */
  section?: boolean
}

/**
 * The one header of the dashboard: title, what the page is for, and its actions on the right.
 * Tabs go below it. Every page has exactly one without `section`.
 */
export function PageHeader({
  title,
  count,
  description,
  actions,
  section = false,
}: Readonly<PageHeaderProps>) {
  const { i18n } = useTranslation()
  const Heading = section ? 'h2' : 'h1'

  return (
    <div
      data-slot={section ? 'section-header' : 'page-header'}
      className={cn(
        // Wraps by the room there is, not by the window: the settings column is narrower.
        'flex shrink-0 flex-wrap items-start justify-between gap-x-6 gap-y-3',
        // As tall as title and description, so what follows starts at the same place everywhere.
        !section && 'min-h-14',
      )}
    >
      <div className="min-w-0 flex-1 basis-72 space-y-1">
        <Heading
          className={cn('tracking-tight', section ? 'text-lg font-semibold' : 'text-2xl font-bold')}
        >
          {title}
          {count !== undefined && (
            <span className="ml-2 font-normal text-muted-foreground tabular-nums">
              ({formatCount(count, i18n.language)})
            </span>
          )}
        </Heading>
        {description && <div className="text-sm text-muted-foreground">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
