import type { ChatMessage } from '@edd_remonts/ai-schadcn-chat'
import * as React from 'react'
import { ActionConfirmationCard } from '../components/ActionConfirmationCard'
import { ActionStatesContext } from '../components/useActionStates'
import { detectIntent } from '../rag/intents'
import type { PersistedActionState } from '../storage/chat-storage'

const ACTION_BLOCK = /```action\s*\n([\s\S]*?)```/

/** Remembers what was done, so a reload does not offer to run it again. */
function SavedActionStates({ id, children }: { id: string; children: React.ReactNode }) {
  const storageKey = `edd-app:chat-action:${id}`
  const [states, setStates] = React.useState<Record<string, PersistedActionState>>(() =>
    JSON.parse(window.localStorage.getItem(storageKey) ?? '{}'),
  )
  const saveState = (key: string, state: PersistedActionState) => {
    const next = { ...states, [key]: state }
    window.localStorage.setItem(storageKey, JSON.stringify(next))
    setStates(next)
  }

  return (
    <ActionStatesContext.Provider value={{ states, saveState }}>
      {children}
    </ActionStatesContext.Provider>
  )
}

/**
 * The confirm button for an action the latest answer proposes. The chat library
 * only renders Markdown, so the card sits between the messages and the input.
 */
export function ChatActions({
  messages,
  isStreaming,
}: {
  messages: ChatMessage[]
  isStreaming: boolean
}) {
  const last = messages.at(-1)
  if (isStreaming || last?.role !== 'assistant') return null

  const actionJson = ACTION_BLOCK.exec(last.content)?.[1]?.trim()
  if (!actionJson) return null

  const askedAboutMessages = messages.some(
    (message) =>
      message.role === 'user' && detectIntent(message.content).includes('contactMessages'),
  )

  return (
    <div className="mx-auto w-full max-w-3xl px-4">
      <SavedActionStates key={last.id} id={last.id}>
        <ActionConfirmationCard actionJson={actionJson} askedAboutMessages={askedAboutMessages} />
      </SavedActionStates>
    </div>
  )
}
