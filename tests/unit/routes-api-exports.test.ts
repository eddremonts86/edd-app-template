import { describe, expect, it } from 'vite-plus/test'

const sources = import.meta.glob<string>('/src/routes/api/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
})

// TanStack Start drops `server` handlers from the browser build, but anything a
// route file exports stays, together with what it imports: that is how the
// provider SDKs reached the browser.
describe('API route files', () => {
  it('export nothing but Route', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(5)
    const extra = Object.entries(sources).flatMap(([file, source]) =>
      [...source.matchAll(/^export (?!const Route\b).*/gm)].map((match) => `${file}: ${match[0]}`),
    )
    expect(extra).toEqual([])
  })
})
