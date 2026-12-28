'use client'

import { ListTodo } from 'lucide-react'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '@/modules/users'
import { useTQuery } from '@/shared/lib/query'
import { toast } from '@/shared/lib/toast'
import { cn } from '@/shared/lib/utils'
import { previewChatActionFn, runChatActionFn } from '../api/chat-actions.fn'
import { ActionCardContent } from './action-card/ActionCardContent'
import { ActionCardFooter } from './action-card/ActionCardFooter'
import { ActionCardHeader } from './action-card/ActionCardHeader'
import {
  DELETE_VISUAL,
  ENTITY_CONFIGS,
  ENTITY_ICONS,
  UPDATE_VISUAL,
  getActionVerb,
  getEntityKey,
  hashAction,
  parseActionPayload,
} from './ActionConfirmationCard.utils'
import { useActionStates } from './useActionStates'

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface ActionConfirmationCardProps {
  actionJson: string
  /** The conversation asked about contact messages, which strangers write. */
  askedAboutMessages?: boolean
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ActionConfirmationCard({
  actionJson,
  askedAboutMessages,
}: ActionConfirmationCardProps) {
  const { t } = useTranslation()
  const { can } = useCurrentUser()
  const { states: actionStates, saveState: saveActionState } = useActionStates()

  const actionKey = React.useMemo(() => hashAction(actionJson), [actionJson])
  const persisted = actionStates[actionKey] ?? null

  const [status, setStatus] = React.useState<'idle' | 'loading' | 'success' | 'error' | 'denied'>(
    persisted?.status ?? 'idle',
  )
  const [resultMessage, setResultMessage] = React.useState(persisted?.message ?? '')

  const payload = React.useMemo(() => parseActionPayload(actionJson), [actionJson])
  // Text from strangers was in the conversation, so it offers nothing to click.
  const steerable =
    askedAboutMessages && can('contact_messages.read') && can('chat:contact_messages.read')
  const preview = useTQuery(
    ['chat-action', actionKey],
    () => previewChatActionFn({ data: payload as never }),
    { enabled: Boolean(payload) && !steerable && !persisted },
  )

  if (!payload) return null

  if (!persisted && (steerable || preview.error || preview.data?.allowed === false)) {
    return (
      <p className="text-muted-foreground my-3 rounded-xl border p-3 text-xs">
        {t(steerable ? 'ai.actionCard.afterMessages' : 'ai.actionCard.notAllowed')}
      </p>
    )
  }
  // Nothing to confirm until the server has said what would change.
  if (!persisted && !preview.data) return null

  const verb = getActionVerb(payload.type)
  const entity = getEntityKey(payload.type)
  const entityConfig = ENTITY_CONFIGS[entity]
  if (!entityConfig) return null

  const label = t(`ai.actionCard.titles.${verb}`)
  const target = preview.data?.allowed ? preview.data.target : null
  const account = target ? `${target.name} (${target.email})` : ''

  // Use verb-specific colors for update/delete
  const visualConfig =
    verb === 'delete'
      ? DELETE_VISUAL
      : verb === 'update'
        ? UPDATE_VISUAL
        : {
            color: entityConfig.color,
            hover: entityConfig.hover,
            bgColor: entityConfig.bgColor,
            borderColor: entityConfig.borderColor,
          }

  const EntityIcon = ENTITY_ICONS[entity as keyof typeof ENTITY_ICONS] || ListTodo

  const handleConfirm = async () => {
    setStatus('loading')
    try {
      const actionResult = await performAction()
      if (actionResult.success) {
        setStatus('success')
        setResultMessage(actionResult.message || t('ai.actionCard.completed'))
        saveActionState(actionKey, {
          status: 'success',
          message: actionResult.message || t('ai.actionCard.completed'),
        })
        toast.success(t('ai.actionCard.success'), {
          description: actionResult.message || t('ai.actionCard.completed'),
        })
      } else {
        setStatus('error')
        setResultMessage(actionResult.message || t('ai.actionCard.failed'))
        saveActionState(actionKey, {
          status: 'error',
          message: actionResult.message || t('ai.actionCard.failed'),
        })
        toast.error(t('ai.actionCard.error'), {
          description: actionResult.message || t('ai.actionCard.failed'),
        })
      }
    } catch {
      setStatus('error')
      setResultMessage(t('ai.actionCard.unexpected'))
      saveActionState(actionKey, {
        status: 'error',
        message: t('ai.actionCard.unexpected'),
      })
      toast.error(t('ai.actionCard.error'), {
        description: t('ai.actionCard.unexpected'),
      })
    }
  }

  const performAction = async (): Promise<{ success: boolean; message?: string }> => {
    const { name } = await runChatActionFn({ data: payload as never })
    const done = {
      create: 'ai.actionCard.userCreated',
      update: 'ai.actionCard.userUpdated',
      delete: 'ai.actionCard.userDeleted',
    }[verb]
    return { success: true, message: t(done, { name: name ?? account }) }
  }

  // The account as stored, then only what the server kept of the proposal.
  const dataEntries: [string, string][] = []
  if (account) dataEntries.push([t('ai.actionCard.fields.account'), account])
  const parsed = preview.data?.allowed ? preview.data.action : null
  if (parsed && 'data' in parsed) {
    for (const [key, value] of Object.entries(parsed.data)) {
      dataEntries.push([t(`ai.actionCard.fields.${key}`, key), String(value)])
    }
  }

  const confirmText = t(`ai.actionCard.confirm.${verb}`)
  const warningText = verb === 'delete' ? t('ai.actionCard.irreversible') : null

  return (
    <div
      className={cn(
        'my-3 rounded-xl border-2 overflow-hidden transition-all duration-300',
        visualConfig.borderColor,
        status === 'success' && 'border-success/30',
        status === 'error' && 'border-destructive/30',
      )}
    >
      {/* Header */}
      <ActionCardHeader
        verb={verb}
        label={label}
        visualConfig={visualConfig}
        EntityIcon={EntityIcon}
      />

      {/* Content */}
      <ActionCardContent
        dataEntries={dataEntries}
        visualConfig={visualConfig}
        warningText={warningText}
        status={status}
      />

      {/* Footer */}
      <ActionCardFooter
        status={status}
        verb={verb}
        visualConfig={visualConfig}
        onConfirm={handleConfirm}
        onCancel={() => {
          setStatus('denied')
          setResultMessage(t('ai.actionCard.cancelled'))
        }}
        resultMessage={resultMessage}
        confirmText={confirmText}
        cancelText={t('ai.actionCard.cancel')}
        processingText={t('ai.actionCard.processing')}
      />
    </div>
  )
}
