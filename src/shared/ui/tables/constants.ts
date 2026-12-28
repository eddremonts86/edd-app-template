/** Rows added each time a table scrolls to its end */
export const TABLE_PAGE_SIZE = 30

/** Where a server-paged table stops loading more rows as it scrolls. */
export const MAX_LOADED_ROWS = 5_000

/** Estimated row height (px) for useVirtualizer */
export const VIRTUAL_ROW_HEIGHT = 64

/** Extra rows rendered outside the visible viewport */
export const VIRTUAL_OVERSCAN = 10

/** A search still running after this (ms) says so */
export const SLOW_AFTER_MS = 1_000

/** Debounce delay (ms) for search input */
export const SEARCH_DEBOUNCE_MS = 300

/** Toast duration (ms) for delete confirmation */
export const DELETE_TOAST_DURATION = 10_000
