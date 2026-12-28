import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { logAudit } from '@/modules/ai/audit'
import { chatMay } from '@/modules/ai/server/chat-sources'
import { createUserFn, deleteUserFn, getUserByIdFn, updateUserFn } from '@/modules/users'
import { isAllowed, requirePermission } from '@/shared/lib/auth/authorize'
import { requireAuthUser } from '@/shared/lib/auth/server'

const account = z.object({ name: z.string().min(1), email: z.email() })

/** What the model may propose. Anything else in it, a role or a password included, is dropped. */
export const chatActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('create_user'), data: account }),
  z.object({ type: z.literal('update_user'), id: z.string(), data: account.partial() }),
  z.object({ type: z.literal('delete_user'), id: z.string() }),
])

const PERMISSIONS = {
  create_user: 'users.create',
  update_user: 'users.update',
  delete_user: 'users.delete',
} as const

/** What a confirmation card shows: the parsed proposal and the account as stored. */
export const previewChatActionFn = createServerFn({ method: 'POST' })
  .validator(chatActionSchema)
  .handler(async ({ data: action }) => {
    const refused = { allowed: false as const }
    if (!(await chatMay(PERMISSIONS[action.type]))) return refused
    if (action.type === 'create_user') return { allowed: true as const, action, target: null }

    // Without seeing the account there is nothing to confirm.
    if (!(await isAllowed('users.read'))) return refused
    const stored = await getUserByIdFn({ data: action.id })
    if (!stored) return refused
    return { allowed: true as const, action, target: { name: stored.name, email: stored.email } }
  })

export const runChatActionFn = createServerFn({ method: 'POST' })
  .validator(chatActionSchema)
  .handler(async ({ data: action, context }) => {
    const permission = PERMISSIONS[action.type]
    await requirePermission(context, permission)
    await requirePermission(context, `chat:${permission}`)

    // The same functions as the Users screen, with their own checks.
    let name: string | undefined
    if (action.type === 'create_user') {
      name = (await createUserFn({ data: action.data })).name
    } else if (action.type === 'update_user') {
      name = (await updateUserFn({ data: { id: action.id, data: action.data } })).name
    } else {
      await deleteUserFn({ data: action.id })
    }

    const asker = await requireAuthUser()
    await logAudit({
      timestamp: new Date().toISOString(),
      locale: '',
      query: `${action.type} ${action.type === 'create_user' ? action.data.email : action.id}`,
      providerId: 'chat',
      model: 'action',
      contextLength: 0,
      user: asker.email ?? asker.userId,
    })

    return { name }
  })
