import type { ComponentType } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export interface ToggleSelectorItem {
  id: string
  name: string
  icon?: ComponentType<{ className?: string }>
  flag?: string
}

interface ToggleSelectorProps {
  items: ToggleSelectorItem[]
  /** Says what the group chooses, for a screen reader. */
  label?: string
  value: string
  onChange: (value: string) => void
}

export function ToggleSelector({ items, label, value, onChange }: ToggleSelectorProps) {
  return (
    <div className="inline-flex rounded-lg border border-border bg-muted/30 p-1">
      <ToggleGroup
        aria-label={label}
        spacing={1}
        value={[value]}
        onValueChange={([next]) => {
          // Pressing the active item would empty the group; keep one selected.
          if (next) onChange(next)
        }}
        className="justify-start"
      >
        {items.map(({ id, name, icon: Icon, flag }) => (
          <ToggleGroupItem
            key={id}
            value={id}
            aria-label={name}
            className="flex items-center gap-2 px-4"
          >
            {flag && <span aria-hidden="true">{flag}</span>}
            {Icon && !flag && <Icon className="size-4" />}
            <span>{name}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}
