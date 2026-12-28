import { gt, ilike, or } from '@tanstack/db'
import { PgDialect } from 'drizzle-orm/pg-core'
import { describe, expect, it, vi } from 'vitest'
import { csvResponse } from '@/shared/lib/db/csv-response'
import { poolOptions } from '@/shared/lib/db/index'
import { users } from '@/shared/lib/db/schema'
import { keyset, searchCondition } from '@/shared/lib/db/table-query'
import { COUNT_CAP, formatCount, searchPatterns } from '@/shared/lib/table/query'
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

  it('has no condition for the first page', () => {
    expect(keyset(users.name, users.id).after(undefined, 'asc')).toBeUndefined()
  })
})

describe('search terms', () => {
  it('matches anywhere from three letters, and only word starts below', () => {
    expect(searchPatterns('ann')).toEqual(['%ann%'])
    expect(searchPatterns('an')).toEqual(['% an%', 'an%'])
    expect(searchPatterns('a')).toEqual(['% a%', 'a%'])
  })

  it('asks every column for every pattern', () => {
    const { params } = render(searchCondition([users.name, users.email], 'an')!)
    expect(params).toEqual(['% an%', 'an%', '% an%', 'an%'])
  })

  it.each(['an', 'ann'])('is read back from what the browser asks for: %s', (term) => {
    const ref = { type: 'ref', path: ['name'] } as never
    const [first, second = first] = searchPatterns(term).map((pattern) => ilike(ref, pattern))
    const query = toTableQuery({ where: or(first, second) }, { sort: 'name', direction: 'asc' })
    expect(query?.search).toBe(term)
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
