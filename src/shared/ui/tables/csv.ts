function toText(value: unknown) {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

/**
 * One CSV cell. Exported rows can hold what a stranger typed into the public contact form, and a
 * spreadsheet runs a cell that starts like a formula, so those get a leading apostrophe.
 */
export function toCsvCell(value: unknown) {
  const text = toText(value)
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

export function downloadCsv(fileName: string, lines: string[][]) {
  if (typeof window === 'undefined') return
  const content = lines.map((cells) => cells.join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8;' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
