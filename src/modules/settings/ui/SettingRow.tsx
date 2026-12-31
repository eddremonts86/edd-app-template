import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'

/** Settings that save themselves the moment they change, one per row. */
export function SettingList({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="divide-y rounded-lg border bg-card text-card-foreground">{children}</div>
}

export function SettingRow({
  label,
  description,
  htmlFor,
  children,
}: Readonly<{
  label: string
  description: string
  /** The control's id, when it is one field; a group names itself. */
  htmlFor?: string
  children: ReactNode
}>) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4">
      <div className="space-y-1">
        {htmlFor ? (
          <Label htmlFor={htmlFor}>{label}</Label>
        ) : (
          <p className="text-sm leading-none font-medium">{label}</p>
        )}
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  )
}
