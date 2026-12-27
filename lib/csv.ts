/** Quotes every field and defuses spreadsheet formulas in user-supplied text. */
export function toCsv(rows: (string | number | null)[][]): string {
  return rows.map((r) => r.map((v) => {
    if (v === null) return ''
    if (typeof v === 'number') return String(v)
    return `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`
  }).join(',')).join('\r\n')
}
