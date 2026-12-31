import { requirePermission } from '@/shared/lib/auth/authorize'
import { csvResponse } from '@/shared/lib/db/csv-response'
import { contactMessageListSchema, listContactMessages } from '../api/contact-messages.fn'

const EXPORT_COLUMNS = ['email', 'createdAt', 'projectType', 'message', 'status'] as const

/** `GET /api/contact-messages/export`: every message matching the table's search and filters. */
export async function exportContactMessages(request: Request): Promise<Response> {
  try {
    await requirePermission(undefined, 'contact_messages.read')
    await requirePermission(undefined, 'contact_messages.export')
  } catch {
    return new Response('Forbidden', { status: 403 })
  }

  const params = new URL(request.url).searchParams
  const query = contactMessageListSchema.safeParse({
    search: params.get('search') ?? undefined,
    match: params.get('match') ?? undefined,
    sort: params.get('sort') ?? undefined,
    direction: params.get('direction') ?? undefined,
    filters: {
      folder: params.get('folder') ?? undefined,
      status: params.get('status') ?? undefined,
      projectType: params.get('projectType') ?? undefined,
    },
  })
  if (!query.success) return new Response('Bad request', { status: 400 })

  return csvResponse({
    fileName: 'contact-messages.csv',
    params,
    columns: EXPORT_COLUMNS,
    sort: query.data.sort,
    fetchRows: async (page) => {
      const { data } = await listContactMessages({ ...query.data, ...page })
      return data.map((message) => ({ ...message }))
    },
  })
}
