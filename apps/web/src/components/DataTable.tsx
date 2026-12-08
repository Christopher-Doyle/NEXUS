import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight } from 'lucide-react'
import { Icon } from './Icon'
import { sortRows, type SortDirection } from './tableSort'

export type Column<Row> = {
  id: string
  header: string
  cell: (row: Row) => ReactNode
  /** Enables a sort button on the header. */
  sortValue?: (row: Row) => string | number
  align?: 'start' | 'end'
  /** Tabular mono figures for IDs, counts and timings. */
  numeric?: boolean
  /** Hide the stacked-card label when the cell speaks for itself (e.g. the title). */
  hideLabelWhenStacked?: boolean
  width?: string
}

type Sort = { id: string; direction: SortDirection }

/**
 * Accessible data table: real <table> semantics, sortable headers with aria-sort,
 * a sticky header inside a bounded scroll region, optional row actions and
 * foldable detail rows. Below ~40rem of container width each row becomes a card.
 */
export function DataTable<Row>({
  caption,
  captionHidden = true,
  columns,
  rows,
  rowKey,
  empty,
  actions,
  actionsLabel = 'Actions',
  detail,
  detailLabel,
  initialSort,
  maxHeight,
}: {
  caption: string
  captionHidden?: boolean
  columns: Column<Row>[]
  rows: Row[]
  rowKey: (row: Row) => string
  empty: ReactNode
  actions?: (row: Row) => ReactNode
  actionsLabel?: string
  detail?: (row: Row) => ReactNode
  detailLabel?: (row: Row) => string
  initialSort?: Sort
  maxHeight?: string
}) {
  const [sort, setSort] = useState<Sort | null>(initialSort ?? null)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())

  const sorted = useMemo(() => {
    const column = columns.find((item) => item.id === sort?.id)
    if (!sort || !column?.sortValue) return rows
    return sortRows(rows, column.sortValue, sort.direction)
  }, [columns, rows, sort])

  function toggleSort(id: string) {
    setSort((current) =>
      current?.id === id
        ? { id, direction: current.direction === 'ascending' ? 'descending' : 'ascending' }
        : { id, direction: 'ascending' },
    )
  }

  function toggleRow(key: string) {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  if (!rows.length) return <div className="data-table__empty">{empty}</div>

  const columnCount = columns.length + (actions ? 1 : 0) + (detail ? 1 : 0)
  return (
    <div className="data-table">
      <div
        className="data-table__scroll"
        role="region"
        aria-label={caption}
        // A horizontally scrollable region must be reachable by keyboard (WCAG 2.1.1).
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        style={maxHeight ? { maxHeight } : undefined}
      >
        <table>
          <caption className={captionHidden ? 'sr-only' : 'data-table__caption'}>{caption}</caption>
          <thead>
            <tr>
              {detail && (
                <th scope="col" className="data-table__toggle-col">
                  <span className="sr-only">Details</span>
                </th>
              )}
              {columns.map((column) => {
                const active = sort?.id === column.id
                return (
                  <th
                    key={column.id}
                    scope="col"
                    aria-sort={active ? sort.direction : undefined}
                    className={column.align === 'end' ? 'align-end' : undefined}
                    style={column.width ? { width: column.width } : undefined}
                  >
                    {column.sortValue ? (
                      <button
                        type="button"
                        className="data-table__sort"
                        onClick={() => toggleSort(column.id)}
                      >
                        {column.header}
                        <Icon
                          icon={
                            !active
                              ? ArrowUpDown
                              : sort.direction === 'ascending'
                                ? ArrowUp
                                : ArrowDown
                          }
                          size={14}
                          weight="semibold"
                          className={active ? undefined : 'muted-icon'}
                        />
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                )
              })}
              {actions && (
                <th scope="col" className="align-end">
                  <span className="sr-only">{actionsLabel}</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => {
              const key = rowKey(row)
              const open = expanded.has(key)
              return (
                <Fragment key={key}>
                  <tr className={open ? 'is-expanded' : undefined}>
                    {detail && (
                      <td className="data-table__toggle-col">
                        <button
                          type="button"
                          className="icon-button icon-button--ghost data-table__expand"
                          aria-expanded={open}
                          aria-controls={`detail-${key}`}
                          aria-label={detailLabel ? detailLabel(row) : 'Show details'}
                          onClick={() => toggleRow(key)}
                        >
                          <Icon icon={ChevronRight} size={18} weight="semibold" />
                        </button>
                      </td>
                    )}
                    {columns.map((column) => (
                      <td
                        key={column.id}
                        data-label={column.hideLabelWhenStacked ? undefined : column.header}
                        className={[
                          column.align === 'end' ? 'align-end' : '',
                          column.numeric ? 'numeric' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {column.cell(row)}
                      </td>
                    ))}
                    {actions && (
                      <td className="align-end data-table__actions">
                        <div className="row-actions">{actions(row)}</div>
                      </td>
                    )}
                  </tr>
                  {detail && (
                    <tr id={`detail-${key}`} className="data-table__detail" hidden={!open}>
                      <td colSpan={columnCount}>{open && detail(row)}</td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
