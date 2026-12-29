import { IconRefresh } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/shared/lib/utils'
import { PageHeader } from '@/shared/ui/PageHeader'
import { fetchAudit } from '../api/ai-audit.api'
import { AiLogSummary } from './AiLogSummary'
import { AiUsageBlocks } from './AiUsageBlocks'

/** What the AI is used for and costs, in the AI configuration. The list has a page of its own. */
export function AiUsage() {
  const { t } = useTranslation()
  const { data, error, refetch, isFetching } = useQuery({
    queryKey: ['ai-audit', 'usage'],
    queryFn: fetchAudit,
    refetchInterval: 30_000,
  })

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        section
        title={t('aiLanguageAudit.usage.title')}
        description={t('aiLanguageAudit.usage.description')}
        actions={
          <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>
            <IconRefresh className={cn(isFetching && 'animate-spin')} />
            {t('common.actions.refresh')}
          </Button>
        }
      />
      {data ? (
        <>
          <AiUsageBlocks rows={data.usage} />
          <AiLogSummary logs={data.logs} />
        </>
      ) : error ? (
        <p role="alert" className="text-sm text-destructive">
          {t('aiLanguageAudit.usage.failed')}
        </p>
      ) : (
        <Skeleton className="h-96" />
      )}
    </div>
  )
}
