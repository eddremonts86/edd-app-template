import { createLiveQueryCollection } from '@tanstack/react-db'
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { invalidateAfterWrite } from '@/shared/lib/query/invalidateAfterWrite'
import { fakeServer, people, renderTable } from './table-harness'
import { viewport } from './virtualizer-mock'

vi.mock('@tanstack/react-virtual', async () =>
  (await import('./virtualizer-mock')).virtualizerMock(),
)
// The real cap is thousands of rows; a test lowers it instead of rendering them all.
const cap = vi.hoisted(() => ({ rows: 5_000 }))
vi.mock('@/shared/ui/tables/constants', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/ui/tables/constants')>()),
  get MAX_LOADED_ROWS() {
    return cap.rows
  },
}))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}))

beforeEach(() => {
  window.localStorage.clear()
  viewport.rows = 1000
  Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true })
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  Element.prototype.scrollIntoView = vi.fn()
  Element.prototype.hasPointerCapture = vi.fn(() => false)
})

const names = () =>
  screen
    .queryAllByRole('row')
    .slice(1)
    .map((row) => row.querySelectorAll('td')[1]?.textContent)
const count = () => screen.getByTestId('table-count').textContent
const loaded = () => waitFor(() => expect(names().length).toBeGreaterThan(0))
const search = (value: string) =>
  fireEvent.change(screen.getByRole('searchbox'), { target: { value } })
const openMenu = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
// Base UI selects an item only for a press that started on it.
const choose = (option: HTMLElement) => {
  fireEvent.pointerDown(option)
  fireEvent.click(option)
}
const pickFilter = (option: string) => {
  fireEvent.click(screen.getByRole('combobox', { name: 'Team' }))
  choose(screen.getByRole('option', { name: option }))
}
const header = (name: string) =>
  screen.getByRole('columnheader', { name: new RegExp(name) }).querySelector('button')!

/** The addresses of the links the table clicked to start a download. */
const clicked: string[] = []

function captureDownloads() {
  const blobs: Blob[] = []
  URL.createObjectURL = vi.fn((blob: Blob) => {
    blobs.push(blob)
    return 'blob:test'
  })
  URL.revokeObjectURL = vi.fn()
  clicked.length = 0
  HTMLAnchorElement.prototype.click = vi.fn(function (this: HTMLAnchorElement) {
    clicked.push(this.getAttribute('href')!)
  })
  return async () => {
    fireEvent.click(screen.getByRole('button', { name: /dataTable.export/ }))
    await waitFor(() => expect(blobs.length).toBeGreaterThan(0))
    return (await blobs.pop()!.text()).split('\n')
  }
}

const NAMES = ['Ann', 'Anna Hansen', 'Bo Than', 'Hans Bo']
const named = () => people(NAMES.length).map((person, index) => ({ ...person, name: NAMES[index] }))
const sources = [
  ['local list', () => ({ rows: named() })],
  ['server-paged list', () => ({ server: fakeServer(named()) })],
] as const
const pickMode = (mode: string) => {
  fireEvent.click(screen.getByRole('combobox', { name: 'dataTable.search.mode' }))
  choose(screen.getByRole('option', { name: new RegExp(`search\\.${mode}(?!Hint)`) }))
}
const shows = (expected: string[]) =>
  waitFor(() => expect(names()).toEqual(expected), { timeout: 3000 })

describe.each(sources)('search modes in a %s', (name, source) => {
  it.each([
    ['auto', 'ha', ['Anna Hansen', 'Hans Bo']],
    ['auto', 'han', ['Anna Hansen', 'Bo Than', 'Hans Bo']],
    ['wordStart', 'han', ['Anna Hansen', 'Hans Bo']],
    ['contains', 'ha', ['Anna Hansen', 'Bo Than', 'Hans Bo']],
    ['exact', 'ann', ['Ann']],
    ['exact', 'bo', []],
    // `_` is a wildcard to the other modes and an ordinary character to this one.
    ['exact', 'an_', []],
  ])('%s finds what it says for "%s"', async (mode, term, expected) => {
    const { collection } = renderTable(source())
    await loaded()
    // Another view holds every row, as rows loaded earlier stay in the collection.
    await createLiveQueryCollection((q) =>
      q
        .from({ row: collection })
        .orderBy(({ row }) => row.name)
        .limit(50),
    ).preload()

    if (mode !== 'auto') pickMode(mode)
    search(term)
    await shows(expected)
  })

  it('warns only when the search has to read the whole server table', async () => {
    renderTable(source())
    await loaded()

    search('ha')
    await shows(['Anna Hansen', 'Hans Bo'])
    expect(screen.queryByText('dataTable.search.slow')).toBeNull()

    pickMode('contains')
    await shows(['Anna Hansen', 'Bo Than', 'Hans Bo'])
    expect(Boolean(screen.queryByText('dataTable.search.slow'))).toBe(name === 'server-paged list')
  })
})

describe('the chosen search mode', () => {
  it('is remembered for the table', async () => {
    const first = renderTable({ rows: named() })
    await loaded()
    pickMode('exact')
    expect(window.localStorage.getItem(`table-search-mode:${first.collection.id}`)).toBe('exact')
    cleanup()

    renderTable({ rows: named() })
    await loaded()
    search('ann')
    await shows(['Ann'])
  })

  it('aborts the requests of a search it replaces', async () => {
    const server = fakeServer(named())
    const answer = server.fetchPage.getMockImplementation()!
    const signals: AbortSignal[] = []
    server.fetchPage.mockImplementation(async (query, signal) => {
      // The first search never answers, as a scan of a huge table.
      if (query.search !== 'zz') return answer(query, signal)
      signals.push(signal!)
      return new Promise<never>(() => {})
    })
    renderTable({ server })
    await loaded()

    search('zz')
    await waitFor(() => expect(signals.length).toBe(2), { timeout: 3000 })
    search('han')
    await shows(['Anna Hansen', 'Bo Than', 'Hans Bo'])
    await waitFor(() => expect(signals.map((signal) => signal.aborted)).toEqual([true, true]))
    // A counter that also asks for a row reads the whole table for a rare term.
    const counters = server.fetchPage.mock.calls.filter(([query]) => query.withTotal)
    expect(counters.every(([query]) => query.limit === 0)).toBe(true)
  })

  it('says so, and does not ask again, when a search times out', async () => {
    const server = fakeServer(named())
    const answer = server.fetchPage.getMockImplementation()!
    server.fetchPage.mockImplementation(async (query, signal) => {
      if (query.search === 'zz') throw new Error('SEARCH_TIMEOUT')
      return answer(query, signal)
    })
    renderTable({ server })
    await loaded()

    search('zz')
    await waitFor(() => expect(screen.getByText('dataTable.search.timeout')).toBeTruthy(), {
      timeout: 3000,
    })
    expect(server.fetchPage.mock.calls.filter(([query]) => query.search === 'zz').length).toBe(2)
  })
})

// The same behaviour is expected of a list held in the browser and of a server-paged one.
describe.each([
  ['local list', () => ({ rows: people(100) })],
  ['server-paged list', () => ({ server: fakeServer(people(100)) })],
])('DataTable over a %s', (_name, source) => {
  it('loads one page at a time and the next one on reaching the end', async () => {
    viewport.rows = 10
    const { rerender } = renderTable(source())
    await loaded()
    expect(count()).toBe('30 / 100')

    viewport.rows = 30
    rerender()
    await waitFor(() => expect(count()).toBe('60 / 100'))

    viewport.rows = 1000
    rerender()
    await waitFor(() => expect(count()).toBe('100 / 100'))
    expect(names()).toEqual(people(100).map((person) => person.name))
  })

  it('searches and filters the whole list, not only the loaded rows', async () => {
    viewport.rows = 10
    renderTable(source())
    await loaded()

    search('person 099')
    await waitFor(() => expect(names()).toEqual(['Person 099']), { timeout: 3000 })
    expect(count()).toBe('1 / 1')

    pickFilter('Team: Blue')
    await waitFor(() => expect(screen.getByText('common.noResults')).toBeTruthy())

    fireEvent.click(screen.getAllByRole('button', { name: 'common.clearSearch' })[0])
    await waitFor(() => expect(names()[0]).toBeTruthy(), { timeout: 3000 })
  })

  it('sorts the whole list from the column header', async () => {
    viewport.rows = 10
    renderTable(source())
    await loaded()

    fireEvent.click(header('Name'))
    await waitFor(() => expect(names()[0]).toBe('Person 099'))
    expect(screen.getByRole('columnheader', { name: /Name/ }).getAttribute('aria-sort')).toBe(
      'descending',
    )

    fireEvent.click(header('Team'))
    await waitFor(() => expect(names()[0]).toBe('Person 001'))
  })

  it('repaints checkboxes on selection, and starts again on a new search', async () => {
    renderTable(source())
    await loaded()
    const boxes = () => screen.getAllByRole('checkbox', { name: 'dataTable.selectRow' })

    fireEvent.click(boxes()[0])
    fireEvent.click(boxes()[1])
    expect(boxes()[0].getAttribute('aria-checked')).toBe('true')
    expect(boxes()[2].getAttribute('aria-checked')).toBe('false')
    expect(count()).toContain('2 dataTable.selected')

    search('person 00')
    await waitFor(() => expect(count()).not.toContain('dataTable.selected'), { timeout: 3000 })
  })

  it('exports the selection, or every matching row with the visible columns', async () => {
    viewport.rows = 10
    const download = captureDownloads()
    const list = source()
    renderTable(list)
    await loaded()

    fireEvent.click(screen.getAllByRole('checkbox', { name: 'dataTable.selectRow' })[1])
    expect(await download()).toEqual(['"Name","Team"', '"Person 001","Blue"'])
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'dataTable.selectRow' })[1])

    openMenu('dataTable.columns')
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Team' }))

    // A server-paged table has not loaded every match: the server is asked for the file.
    if ('server' in list) {
      fireEvent.click(screen.getByRole('button', { name: /dataTable.export/ }))
      const url = new URL(clicked.at(-1)!, 'http://localhost')
      expect(url.pathname).toBe('/people.csv')
      expect([...url.searchParams]).toEqual([
        ['sort', 'name'],
        ['direction', 'asc'],
        ['column', 'name:Name'],
      ])
      return
    }

    const csv = await download()
    expect(csv).toHaveLength(101)
    expect(csv[0]).toBe('"Name"')
    expect(csv[100]).toBe('"Person 099"')
  })
})

describe('DataTable', () => {
  it('neutralises spreadsheet formulas in the export', async () => {
    const download = captureDownloads()
    renderTable({
      rows: [{ id: '1', name: '=HYPERLINK("http://x")', team: '-2+3', _sort: {} }],
    })
    await loaded()

    expect((await download())[1]).toBe(`"'=HYPERLINK(""http://x"")","'-2+3"`)
  })

  it('shows the detail of a row under it when clicked', async () => {
    renderTable({ rows: people(2) }, { renderExpanded: (person) => <p>About {person.name}</p> })
    await loaded()

    fireEvent.click(screen.getByText('Person 001'))
    expect(screen.getByText('About Person 001')).toBeTruthy()
    fireEvent.click(screen.getByText('Person 001'))
    expect(screen.queryByText('About Person 001')).toBeNull()
  })

  it('reports a failed load and recovers on retry', async () => {
    const server = fakeServer(people(3))
    const answer = server.fetchPage.getMockImplementation()!
    server.fetchPage.mockRejectedValue(new Error('offline'))
    renderTable({ server })

    const retry = await screen.findByRole('button', { name: /retry/i }, { timeout: 3000 })
    server.fetchPage.mockImplementation(answer)
    await act(async () => {
      fireEvent.click(retry)
    })
    await waitFor(() => expect(names()).toHaveLength(3), { timeout: 3000 })
  })
})

describe('DataTable state in the URL', () => {
  const box = () => screen.getByRole('searchbox') as HTMLInputElement

  it('opens with the search, filter and order of the address', async () => {
    renderTable({ rows: named() }, {}, undefined, '/?q=han&team=Blue&sort=name&dir=desc')

    await shows(['Bo Than', 'Anna Hansen'])
    expect(box().value).toBe('han')
  })

  it('writes what the user picks, replacing the history entry', async () => {
    const { router } = renderTable({ rows: people(10) })
    await loaded()
    const entries = router.history.length

    search('person 00')
    await waitFor(() => expect(router.state.location.search).toEqual({ q: 'person 00' }))
    pickFilter('Team: Red')
    fireEvent.click(header('Name'))
    await waitFor(() =>
      expect(router.state.location.search).toEqual({
        q: 'person 00',
        team: 'Red',
        sort: 'name',
        dir: 'desc',
      }),
    )
    expect(router.history.length).toBe(entries)

    // Back to the default order: no params for it.
    fireEvent.click(header('Name'))
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('sort'))
  })

  it('follows the address when it changes by itself', async () => {
    const { router } = renderTable({ rows: named() })
    await loaded()

    await act(() => router.navigate({ to: '.', search: { q: 'ann' } as never }))
    await shows(['Ann', 'Anna Hansen'])
    expect(box().value).toBe('ann')
  })

  it('ignores values the address should not have', async () => {
    renderTable({ rows: named() }, {}, undefined, '/?team=Green&sort=password&dir=up')

    await shows(['Ann', 'Anna Hansen', 'Bo Than', 'Hans Bo'])
  })
})

describe('DataTable over a very long list', () => {
  it('stops loading at the cap and says so', async () => {
    cap.rows = 90
    renderTable({ server: fakeServer(people(200)) })

    await waitFor(() => expect(screen.getByText('dataTable.capped')).toBeTruthy(), {
      timeout: 3000,
    })
    expect(count()).toBe('90 / 200')
    cap.rows = 5_000
  })
})

describe('DataTable changing what it asks a slow server', () => {
  it('keeps its rows through a search and a sort, without asking for everything', async () => {
    viewport.rows = 10
    const server = fakeServer(people(500))
    const answer = server.fetchPage.getMockImplementation()!
    server.fetchPage.mockImplementation(async (query) => {
      await new Promise((resolve) => setTimeout(resolve, 30))
      return answer(query)
    })
    renderTable({ server })
    await waitFor(() => expect(count()).toBe('30 / 500'))

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'person' } })
    await waitFor(() =>
      expect(server.fetchPage.mock.calls.some(([q]) => q.search && q.sort)).toBe(true),
    )
    await new Promise((resolve) => setTimeout(resolve, 200))
    fireEvent.click(screen.getByRole('button', { name: /Team/ }))
    await new Promise((resolve) => setTimeout(resolve, 400))

    expect(count()).toBe('30 / 500')
    expect(server.fetchPage.mock.calls.filter(([q]) => q.limit > 31)).toEqual([])
  })
})

describe('DataTable inside a form', () => {
  it('has no button that would submit it', async () => {
    renderTable({ rows: named() })
    await loaded()

    const untyped = screen
      .getAllByRole('button')
      .filter((button) => button.getAttribute('type') !== 'button')
    expect(untyped.map((button) => button.textContent)).toEqual([])
  })
})

describe('DataTable while its first page is still loading', () => {
  it('shows a row saved meanwhile', async () => {
    const server = fakeServer([])
    const answer = server.fetchPage.getMockImplementation()!
    let release = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    // Every page asked for before the save is read before it and answers after it.
    let saved = false
    server.fetchPage.mockImplementation(async (query, signal) => {
      const early = !saved && Boolean(query.limit)
      const page = await answer(query, signal)
      if (early) await gate
      return page
    })
    const { queryClient } = renderTable({ server })
    await waitFor(() => expect(server.fetchPage.mock.calls.some(([q]) => q.limit)).toBe(true))

    server.data.push(people(1)[0])
    saved = true
    // What a mutation does after saving.
    void invalidateAfterWrite(queryClient, ['people'])
    release()

    await waitFor(() => expect(names()).toEqual(['Person 000']))
  })
})
