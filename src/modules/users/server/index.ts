import { requirePermission } from '@/shared/lib/auth/authorize'
import { csvResponse } from '@/shared/lib/db/csv-response'
import { listUsers, userListSchema } from '../api/users.fn'

const EXPORT_COLUMNS = ['name', 'email', 'roleKey', 'provider', 'createdAt'] as const

/** `GET /api/users/export`: every user matching the table's search, filters and order. */
export async function exportUsers(request: Request): Promise<Response> {
  try {
    await requirePermission(undefined, 'users.read')
    await requirePermission(undefined, 'users.export')
  } catch {
    return new Response('Forbidden', { status: 403 })
  }

  const params = new URL(request.url).searchParams
  const query = userListSchema.safeParse({
    search: params.get('search') ?? undefined,
    match: params.get('match') ?? undefined,
    sort: params.get('sort') ?? undefined,
    direction: params.get('direction') ?? undefined,
    filters: {
      roleKey: params.get('roleKey') ?? undefined,
      provider: params.get('provider') ?? undefined,
    },
  })
  if (!query.success) return new Response('Bad request', { status: 400 })

  return csvResponse({
    fileName: 'users.csv',
    params,
    columns: EXPORT_COLUMNS,
    sort: query.data.sort,
    fetchRows: async (page) => {
      const { data } = await listUsers({ ...query.data, ...page })
      return data.map((user) => ({ ...user }))
    },
  })
}
