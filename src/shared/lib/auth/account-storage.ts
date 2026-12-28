/** What the chat keeps in this browser belongs to one account, and goes when the account does. */
const OWNER_KEY = 'edd-app:chat-owner'
const PRIVATE_KEYS = /^(ai-schadcn-chat|edd-app:chat-action):/

export function keepChatFor(userId: string | null, storage: Storage = window.localStorage): void {
  if (storage.getItem(OWNER_KEY) === userId) return

  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
  for (const key of keys) {
    if (key && PRIVATE_KEYS.test(key)) storage.removeItem(key)
  }

  if (userId) storage.setItem(OWNER_KEY, userId)
  else storage.removeItem(OWNER_KEY)
}
