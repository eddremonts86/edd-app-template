import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { keepChatFor } from '@/shared/lib/auth/account-storage'

const CHAT = 'ai-schadcn-chat:conversation:conv_1'
const ACTION = 'edd-app:chat-action:msg_1'
const THEME = 'ai-schadcn-theme'

const held = () => [CHAT, ACTION, THEME].filter((key) => localStorage.getItem(key) !== null)

describe('the chat this browser holds', () => {
  beforeEach(() => {
    localStorage.clear()
    keepChatFor('first')
    for (const key of [CHAT, ACTION, THEME]) localStorage.setItem(key, 'x')
  })

  it('stays for the account that wrote it', () => {
    keepChatFor('first')
    expect(held()).toEqual([CHAT, ACTION, THEME])
  })

  it.each([
    ['another account signs in', 'second'],
    ['the account signs out', null],
  ])('goes when %s', (_case, userId) => {
    keepChatFor(userId)
    expect(held()).toEqual([THEME])
  })

  it('goes once when nothing says whose it is', () => {
    localStorage.removeItem('edd-app:chat-owner')
    keepChatFor('second')
    expect(held()).toEqual([THEME])
  })
})
