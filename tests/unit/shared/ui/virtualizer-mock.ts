// Kept apart from the harness: the mock factory must not import anything that imports the table.

/** How many virtual rows the mocked virtualizer "shows"; jsdom has no layout of its own. */
export const viewport = { rows: 1000 }

export const virtualizerMock = () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: Math.min(count, viewport.rows) }, (_, index) => ({
        index,
        start: index,
        end: index + 1,
      })),
    getTotalSize: () => count,
    measureElement: () => undefined,
  }),
})
