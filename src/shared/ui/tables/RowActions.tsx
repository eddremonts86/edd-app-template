import type * as React from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/shared/lib/utils'

export interface RowAction {
  label: string
  icon: React.ComponentType<{ className?: string }>
  onClick: () => void
  destructive?: boolean
  disabled?: boolean
}

/** The actions of one row: the same icon buttons in every table. */
export function RowActions({ actions }: { actions: RowAction[] }) {
  return (
    <div className="flex items-center justify-end gap-1">
      {actions.map(({ label, icon: Icon, onClick, destructive, disabled }) => (
        <Button
          key={label}
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            'h-8 w-8 text-muted-foreground',
            destructive
              ? 'hover:text-destructive hover:bg-destructive/10'
              : 'hover:text-foreground',
          )}
          title={label}
          aria-label={label}
          disabled={disabled}
          onClick={(event) => {
            event.stopPropagation()
            onClick()
          }}
        >
          <Icon className="h-4 w-4" />
        </Button>
      ))}
    </div>
  )
}
