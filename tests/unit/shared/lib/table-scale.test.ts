import { eq, gt, ilike, lower, or } from '@tanstack/db'
import { PgDialect } from 'drizzle-orm/pg-core'
import { describe, expect, it, vi } from 'vite-plus/test'
import { csvResponse } from '@/shared/lib/db/csv-response'
import { poolOptions } from '@/shared/lib/db/index'
import { users } from '@/shared/lib/db/schema'
import { keyset, rethrowTimeout, searchCondition } from '@/shared/lib/db/table-query'
import {
  COUNT_CAP,
  formatCount,
  isSlowSearch,
  resolveMatch,
  searchPatterns,
  wordStartRegex,
} from '@/shared/lib/table/query'
import { fetchInPages, toTableQuery } from '@/shared/ui/tables/collections'

const render = (chunk: Parameters<PgDialect['sqlToQuery']>[0]) => new PgDialect().sqlToQuery(chunk)

describe('keyset paging', () => {
  it('starts a page right after the last key, on the value and the id', () => {
    const { sql, params } = render(
      keyset(users.name, users.id).after('ana lopez\u0001id-7', 'asc')!,
    )
    expect(sql).toContain('translate(lower("users"."name")')
    expect(sql).toMatch(/> \(\$1, \$2\)$/)
    expect(params).toEqual(['ana lopez', 'id-7'])
  })

  it('walks backwards for a descending order, casting a time', () => {
    const { sql } = render(
      keyset(users.createdAt, users.id, 'time').after('2026-01-01T00:00:00.000000\u0001a', 'desc')!,
    )
    expect(sql).toMatch(/< \(\$1::timestamp, \$2\)$/)
  })

  it('can order so that no index is walked to find the matches', () => {
    const { orderBy } = keyset(users.createdAt, users.id, 'time')
    expect(render(orderBy('desc')[0]).sql).toBe('"users"."created_at" desc')
    expect(render(orderBy('desc', true)[0]).sql).toBe(`("users"."created_at" + interval '0') desc`)
  })

  it('has no condition for the first page', () => {
    expect(keyset(users.name, users.id).after(undefined, 'asc')).toBeUndefined()
  })
})

describe('search terms', () => {
  it('matches anywhere from three letters, and only word starts below', () => {
    expect(searchPatterns('ann', 'contains')).toEqual(['%ann%'])
    expect(searchPatterns('an', 'wordStart')).toEqual([
      '% an%',
      '%\nan%',
      '%@an%',
      '%.an%',
      '%-an%',
      'an%',
    ])
  })

  it('asks every column for every pattern', () => {
    const { params } = render(searchCondition([users.name, users.email], 'an')!)
    expect(params).toEqual(['(^|[ \n@.-])an', '(^|[ \n@.-])an'])
  })

  it.each([
    ['an', 'auto', 'wordStart'],
    ['ann', 'auto', 'contains'],
    ['an', 'contains', 'contains'],
    ['ann', 'wordStart', 'wordStart'],
  ] as const)('"%s" in %s mode is read back from the browser as %s', (term, mode, match) => {
    const ref = { type: 'ref', path: ['name'] } as never
    const [first, second] = searchPatterns(
      term,
      resolveMatch(term, mode) as 'contains' | 'wordStart',
    ).map((pattern) => ilike(ref, pattern))
    const where = second ? or(first, second) : first
    const query = toTableQuery({ where }, { sort: 'name', direction: 'asc' })
    expect(query).toMatchObject({ search: term, match })
  })

  it('reads an exact search back from the browser, literally', () => {
    const ref = { type: 'ref', path: ['email'] } as never
    const where = or(eq(lower(ref), 'a_b@x.test'), eq(lower(ref), 'a_b@x.test'))
    const query = toTableQuery({ where }, { sort: 'name', direction: 'asc' })
    expect(query).toMatchObject({ search: 'a_b@x.test', match: 'exact', filters: {} })
  })

  it('takes a word-start term literally in the database', () => {
    expect(wordStartRegex('a.b(')).toBe('(^|[ \n@.-])a\\.b\\(')
  })

  it('compares lower-cased columns for an exact search, as the indexes hold them', () => {
    const { sql, params } = render(searchCondition([users.name, users.email], 'A_b%', 'exact')!)
    expect(sql).toBe('(lower("users"."name") = lower($1) or lower("users"."email") = lower($2))')
    expect(params).toEqual(['A_b%', 'A_b%'])
  })

  it('knows which searches no index serves', () => {
    expect(isSlowSearch('an', 'contains')).toBe(true)
    expect(isSlowSearch('@', 'auto')).toBe(true)
    expect(isSlowSearch('an', 'auto')).toBe(false)
    expect(isSlowSearch('a', 'exact')).toBe(false)
    expect(isSlowSearch('@', 'exact')).toBe(false)
    expect(isSlowSearch('ann', 'contains')).toBe(false)
    expect(isSlowSearch('', 'contains')).toBe(false)
  })

  it('names a cancelled statement, and leaves other errors alone', () => {
    const cancelled = Object.assign(new Error('Failed query'), { cause: { code: '57014' } })
    expect(() => rethrowTimeout(cancelled)).toThrow('SEARCH_TIMEOUT')
    expect(() => rethrowTimeout(new Error('other'))).toThrow('other')
  })
})

describe('what the collection asks the server', () => {
  const sortDefault = { sort: 'createdAt', direction: 'desc' } as const

  it('turns the library cursor into `after`', () => {
    const cursor = gt({ type: 'ref', path: ['_sort', 'name'] } as never, 'b\u00012')
    const query = toTableQuery(
      { limit: 30, cursor: { whereFrom: cursor, whereCurrent: cursor } },
      sortDefault,
    )
    expect(query).toMatchObject({ after: 'b\u00012', limit: 30 })
  })

  it('reads a long refresh page by page, each after the previous one', async () => {
    const all = Array.from({ length: 450 }, (_, i) => ({ _sort: { name: String(i + 1000) } }))
    const fetchRows = vi.fn(async ({ after, limit }: { after?: string; limit: number }) =>
      all.filter((row) => !after || row._sort.name > after).slice(0, limit),
    )
    const rows = await fetchInPages({ filters: {}, sort: 'name', limit: 500 }, fetchRows)
    expect(rows).toEqual(all)
    expect(fetchRows.mock.calls.map(([query]) => query.limit)).toEqual([200, 200, 100])
  })
})

describe('streamed CSV', () => {
  it('writes every batch, only the asked columns, and neutralises formulas', async () => {
    const rows = Array.from({ length: 1_001 }, (_, i) => ({
      name: i === 0 ? '=1+1' : `n${i}`,
      secret: 'no',
      _sort: { name: String(i) },
    }))
    const fetchRows = vi.fn(async ({ after, limit }: { after?: string; limit: number }) => {
      const start = after === undefined ? 0 : Number(after) + 1
      return rows.slice(start, start + limit)
    })
    const response = csvResponse({
      fileName: 'x.csv',
      params: new URLSearchParams([
        ['column', 'name:Name'],
        ['column', 'secret:Secret'],
      ]),
      columns: ['name'],
      sort: 'name',
      fetchRows,
    })
    const lines = (await response.text()).trimEnd().split('\n')
    expect(lines).toHaveLength(1_002)
    expect(lines.slice(0, 2)).toEqual(['"Name"', `"'=1+1"`])
    expect(lines.at(-1)).toBe('"n1000"')
    expect(fetchRows).toHaveBeenCalledTimes(2)
    expect(response.headers.get('content-disposition')).toBe('attachment; filename="x.csv"')
  })
})

describe('counts and pool', () => {
  it('shows a capped total with a plus', () => {
    expect(formatCount(COUNT_CAP, 'en')).toBe('10000')
    expect(formatCount(COUNT_CAP + 1, 'en')).toBe('10,000+')
  })

  it('limits statements by default and can send no timeout', () => {
    expect(poolOptions({}).connection).toEqual({ statement_timeout: 30_000 })
    expect(poolOptions({ DATABASE_STATEMENT_TIMEOUT_MS: '0' }).connection).toEqual({})
    expect(poolOptions({ DATABASE_POOL_MAX: '25' }).max).toBe(25)
  })
})
