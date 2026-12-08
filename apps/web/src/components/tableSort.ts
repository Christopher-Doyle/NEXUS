export type SortDirection = 'ascending' | 'descending'

/**
 * Stable sort for table rows by one column's sort value. Numbers compare
 * numerically; strings use a locale-aware natural order, so `step 10` follows
 * `step 9`. The input array is never mutated.
 */
export function sortRows<Row>(
  rows: Row[],
  sortValue: (row: Row) => string | number,
  direction: SortDirection,
): Row[] {
  const factor = direction === 'ascending' ? 1 : -1
  return rows
    .map((row, index) => ({ row, index, value: sortValue(row) }))
    .sort((a, b) => {
      const order =
        typeof a.value === 'number' && typeof b.value === 'number'
          ? a.value - b.value
          : String(a.value).localeCompare(String(b.value), undefined, { numeric: true })
      return order * factor || a.index - b.index
    })
    .map((entry) => entry.row)
}
