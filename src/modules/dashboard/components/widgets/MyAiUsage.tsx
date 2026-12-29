import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { AiUsageBlocks } from '@/modules/settings'
import { useMyAiUsage } from '../../api/dashboard.queries'

/** The reader's own questions to the AI and the tokens they took, never anyone else's. */
export function MyAiUsage() {
  const { t } = useTranslation()
  const { data: rows, isError, refetch } = useMyAiUsage()

  if (rows?.length) return <AiUsageBlocks rows={rows} personal cards />
  return (
    <Card data-card className="flex flex-col items-start gap-3 p-6">
      <h2 className="font-semibold">{t('aiLanguageAudit.usage.mine.title')}</h2>
      {rows ? (
        <p className="text-sm text-muted-foreground">{t('aiLanguageAudit.usage.mine.empty')}</p>
      ) : isError ? (
        <>
          <p role="alert" className="text-sm text-destructive">
            {t('aiLanguageAudit.usage.failed')}
          </p>
          <Button variant="outline" className="h-11 md:h-9" onClick={() => void refetch()}>
            {t('common.retry')}
          </Button>
        </>
      ) : (
        <Skeleton className="h-80 w-full" />
      )}
    </Card>
  )
}
