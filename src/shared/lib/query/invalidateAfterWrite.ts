import type { QueryClient, QueryKey } from '@tanstack/react-query'

/**
 * Refetch what a write made stale. A query still on its first load has no data, and invalidating
 * it only waits for the request already running, which may have read from before the write: that
 * request is cancelled first.
 */
export async function invalidateAfterWrite(queryClient: QueryClient, queryKey: QueryKey) {
  await queryClient.cancelQueries({
    queryKey,
    predicate: (query) => query.state.data === undefined,
  })
  await queryClient.invalidateQueries({ queryKey })
}
