import { toCsvCell } from '../../ui/tables/csv'

const BATCH = 1_000

/** A table row with the sort keys its next page starts after. */
type Row = Record<string, unknown> & { _sort: Record<string, string> }

/** `column=id:Label` pairs from the request, restricted to the fields the table offers. */
function pickColumns(params: URLSearchParams, allowed: readonly string[]) {
  const asked = params.getAll('column').flatMap((entry) => {
    const split = entry.indexOf(':')
    const id = split < 0 ? entry : entry.slice(0, split)
    return allowed.includes(id) ? [{ id, label: split < 0 ? id : entry.slice(split + 1) }] : []
  })
  return asked.length ? asked : allowed.map((id) => ({ id, label: id }))
}

/**
 * Stream every match as CSV, one keyset page at a time, so neither the server nor the browser ever
 * holds the whole result. The next page is read only when the client has taken the previous one.
 */
export function csvResponse({
  fileName,
  params,
  columns,
  sort,
  fetchRows,
}: {
  fileName: string
  params: URLSearchParams
  columns: readonly string[]
  sort: string
  fetchRows: (page: { after?: string; limit: number }) => Promise<Row[]>
}): Response {
  const picked = pickColumns(params, columns)
  const encoder = new TextEncoder()
  const line = (cells: unknown[]) => `${cells.map(toCsvCell).join(',')}\n`
  let after: string | undefined

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(line(picked.map((column) => column.label))))
    },
    async pull(controller) {
      const rows = await fetchRows({ after, limit: BATCH })
      if (rows.length) {
        const text = rows.map((row) => line(picked.map((column) => row[column.id]))).join('')
        controller.enqueue(encoder.encode(text))
        after = rows[rows.length - 1]._sort[sort]
      }
      if (rows.length < BATCH) controller.close()
    },
  })

  return new Response(body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${fileName}"`,
      'cache-control': 'no-store',
    },
  })
}
