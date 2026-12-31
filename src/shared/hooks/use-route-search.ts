import { useNavigate, useSearch } from '@tanstack/react-router'
import * as React from 'react'

export type RouteSearch = Record<string, string | undefined>

/**
 * The current route's search params, as its `validateSearch` left them, and a way to change them.
 * With `push`, going back undoes the change.
 */
export function useRouteSearch() {
  const search = useSearch({ strict: false }) as RouteSearch
  const navigate = useNavigate()
  const setSearch = React.useCallback(
    (patch: RouteSearch, { reset = false, push = false } = {}) => {
      const next = (previous: RouteSearch) => (reset ? patch : { ...previous, ...patch })
      // `to: '.'` is whichever route is showing, so its params are not known statically.
      void navigate({ to: '.', search: next as never, replace: !push, resetScroll: false })
    },
    [navigate],
  )
  return [search, setSearch] as const
}
