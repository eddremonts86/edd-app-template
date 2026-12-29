import { cn } from '@/shared/lib/utils'

/**
 * The mark: a foundation with one module dropping into its open corner, which
 * is what the starter is. It takes the text colour and the theme's primary, so
 * it follows whichever theme is live. Decorative: the name sits beside it.
 */
export function AppLogo({ className }: Readonly<{ className?: string }>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn('size-6 shrink-0', className)}
    >
      <path d="M5 2h3a3 3 0 0 1 3 3v5a3 3 0 0 0 3 3h5a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z" />
      <rect
        x="14"
        y="2"
        width="8"
        height="8"
        rx="2.5"
        transform="rotate(12 18 6)"
        className="fill-primary"
      />
    </svg>
  )
}
