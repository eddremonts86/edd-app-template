import { labelsDa, labelsEn, labelsEs } from '@edd_remonts/ai-schadcn-chat'
import { act, render, screen } from '@testing-library/react'
import { afterAll, describe, expect, it, vi } from 'vite-plus/test'
import { AiChatSurface, createChatConfig } from '@/modules/ai/chat'
import i18n from '@/shared/lib/i18n/i18n'

// It reaches server-only code.
vi.mock('@/modules/ai/chat/ChatActions', () => ({ ChatActions: () => null }))

// jsdom has none.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
)

const config = createChatConfig({ persistKey: 'test:chat-labels' })

describe('AiChatSurface', () => {
  afterAll(() => i18n.changeLanguage('en'))

  it('shows the chat texts in the language of the app, also after a change', async () => {
    await i18n.changeLanguage('es')
    render(<AiChatSurface config={config} />)
    expect(await screen.findByRole('button', { name: labelsEs.sendMessage })).toBeTruthy()

    await act(() => i18n.changeLanguage('dk'))
    expect(screen.getByRole('button', { name: labelsDa.sendMessage })).toBeTruthy()

    await act(() => i18n.changeLanguage('en'))
    expect(screen.getByRole('button', { name: labelsEn.sendMessage })).toBeTruthy()
  })
})
