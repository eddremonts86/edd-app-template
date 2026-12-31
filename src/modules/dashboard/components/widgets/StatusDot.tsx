import { cn } from '@/shared/lib/utils'
import type { ServiceState } from '../../model/system'

const COLORS: Record<ServiceState, string> = {
  ok: 'bg-success',
  warning: 'bg-warning',
  error: 'bg-destructive',
  off: 'bg-muted-foreground/40',
}

/** The color is only a hint: `label` says the same to whoever does not see it. */
export function StatusDot({ state, label }: Readonly<{ state: ServiceState; label: string }>) {
  return (
    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', COLORS[state])}>
      <span className="sr-only">{label}</span>
    </span>
  )
}
