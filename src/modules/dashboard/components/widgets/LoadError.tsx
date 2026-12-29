import { IconAlertTriangle } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/shared/lib/utils'

export function SkeletonCard({ className }: Readonly<{ className: string }>) {
  return (
    <Card data-card className={cn('flex flex-col gap-4 p-6', className)}>
      <Skeleton className="h-6 w-40" />
      <Skeleton className="flex-1" />
    </Card>
  )
}

/** Nothing loaded, or a refresh failed over numbers that are now old. Never a zero. */
export function LoadError({
  isStale,
  onRetry,
}: Readonly<{ isStale: boolean; onRetry: () => void }>) {
  const { t } = useTranslation()
  return (
    <Alert variant={isStale ? 'warning' : 'destructive'}>
      <IconAlertTriangle className="size-5" aria-hidden />
      {/* AlertTitle is an h5, a level this page skips. */}
      <h2 className="mb-1 text-sm font-semibold">
        {isStale ? t('dashboard.overview.stale.title') : t('dashboard.error.title')}
      </h2>
      <AlertDescription className="space-y-3 text-sm text-foreground opacity-100">
        <p>
          {isStale ? t('dashboard.overview.stale.description') : t('dashboard.error.description')}
        </p>
        <Button variant="outline" className="h-11 md:h-9" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      </AlertDescription>
    </Alert>
  )
}
