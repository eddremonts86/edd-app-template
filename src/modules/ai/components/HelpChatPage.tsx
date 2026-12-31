import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/shared/ui/PageHeader'
import { AiChatSurface, createChatConfig, welcomeTexts } from '../chat'

/**
 * The help surface is `@edd_remonts/ai-schadcn-chat`. It replaced ~1.3k lines
 * of bespoke chat UI that reimplemented streaming, markdown rendering,
 * transcript persistence and provider selection — all of which the library
 * already does, and now does the same way as the global search.
 */
export function HelpChatPage() {
  const { t } = useTranslation()

  const config = React.useMemo(
    () =>
      createChatConfig({
        persistKey: 'edd-app:help-chat',
        ui: {
          ...welcomeTexts(t),
          title: t('ai.chat.title'),
          subtitle: t('ai.chat.supportAssistant'),
          placeholder: t('ai.chat.placeholder'),
        },
      }),
    [t],
  )

  return (
    <div className="flex h-full min-h-0 flex-col gap-6">
      <PageHeader title={t('sidebar.secondary.help')} description={t('ai.chat.emptyDescription')} />

      <AiChatSurface
        config={config}
        layout="fullpage"
        className="min-h-0 flex-1"
        fallback={<p className="text-muted-foreground text-sm">{t('common.loading')}</p>}
      />
    </div>
  )
}
