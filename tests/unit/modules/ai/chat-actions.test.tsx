import type { ChatMessage } from '@edd_remonts/ai-schadcn-chat'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vite-plus/test'
import { ChatActions } from '@/modules/ai/chat/ChatActions'

vi.mock('@/modules/ai/components/ActionConfirmationCard', () => ({
  ActionConfirmationCard: ({ actionJson }: { actionJson: string }) => <button>{actionJson}</button>,
}))

const answer = (content: string) =>
  [{ id: 'm1', role: 'assistant', content }] as unknown as ChatMessage[]
const action = '{"type":"create_user","data":{"name":"Ana"}}'
const proposal = answer(`Sure.\n\n\`\`\`action\n${action}\n\`\`\`\n`)

describe('ChatActions', () => {
  it('offers the action the latest answer proposes, once it has finished', () => {
    const { rerender } = render(<ChatActions messages={proposal} isStreaming />)
    expect(screen.queryByRole('button')).toBeNull()

    rerender(<ChatActions messages={proposal} isStreaming={false} />)
    expect(screen.getByRole('button').textContent).toBe(action)

    rerender(<ChatActions messages={answer('Just text')} isStreaming={false} />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
