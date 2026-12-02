import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import * as React from 'react'
import { ChevronDown, ChevronUp, ChevronsUpDown } from 'lucide-react'
import { cn } from '../../lib/cn'
import { DUR, EASE_OUT } from '../../lib/motion'
import { Skeleton } from '../ui/Primitives'

export interface Column<T> {
  key: string
  header: React.ReactNode
  width?: string
  align?: 'left' | 'right'
  className?: string
  /** Provide a value to make this column sortable. */
  sortValue?: (row: T) => string | number | null | undefined
  /** Hide this column below a breakpoint to keep the table tidy on narrow consoles. */
  hideBelow?: 'xl'
  render: (row: T) => React.ReactNode
}

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  loading,
  error,
  onRetry,
  empty,
  rowClassName,
  onRowClick,
  rowAccent,
  highlightId,
  caption,
}: {
  columns: Column<T>[]
  rows: T[]
  loading?: boolean
  error?: string | null
  onRetry?: () => void
  empty: React.ReactNode
  rowClassName?: (row: T) => string
  onRowClick?: (row: T, e: React.MouseEvent) => void
  rowAccent?: (row: T) => boolean
  highlightId?: string | null
  caption: string
}) {
  const reduce = useReducedMotion()
  const [sort, setSort] = React.useState<{ key: string; direction: 'asc' | 'desc' } | null>(null)
  const sortedRows = React.useMemo(() => {
    if (!sort) return rows
    const column = columns.find((item) => item.key === sort.key)
    if (!column?.sortValue) return rows
    const sign = sort.direction === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => {
      const left = column.sortValue!(a)
      const right = column.sortValue!(b)
      if (left == null) return right == null ? 0 : 1
      if (right == null) return -1
      if (typeof left === 'number' && typeof right === 'number') return (left - right) * sign
      return String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' }) * sign
    })
  }, [columns, rows, sort])

  return (
    <div className="overflow-x-auto quiet-scroll">
      <table className="w-full min-w-[600px] text-left">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-10">
          <tr className="border-b border-border bg-surface">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                style={{ width: c.width }}
                className={cn(
                  'h-9 whitespace-nowrap bg-surface px-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint',
                  c.align === 'right' && 'text-right',
                  c.hideBelow === 'xl' && 'hidden xl:table-cell',
                  c.className,
                  c.sortValue && 'p-0',
                )}
                aria-sort={sort?.key === c.key ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}
              >
                {c.sortValue ? (
                  <button
                    type="button"
                    onClick={() => setSort((current) => ({
                      key: c.key,
                      direction: current?.key === c.key && current.direction === 'asc' ? 'desc' : 'asc',
                    }))}
                    className={cn(
                      'flex h-9 w-full items-center gap-1.5 px-4 text-left transition-colors hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
                      c.align === 'right' && 'justify-end text-right',
                      sort?.key === c.key ? 'text-text' : 'text-faint',
                    )}
                    aria-label={`Sort by ${typeof c.header === 'string' ? c.header : c.key} ${sort?.key === c.key && sort.direction === 'asc' ? 'descending' : 'ascending'}`}
                    title={`Sort by ${typeof c.header === 'string' ? c.header : c.key}`}
                  >
                    <span>{c.header}</span>
                    {sort?.key === c.key
                      ? sort.direction === 'asc'
                        ? <ChevronUp aria-hidden className="size-3.5 shrink-0" />
                        : <ChevronDown aria-hidden className="size-3.5 shrink-0" />
                      : <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 opacity-60" />}
                  </button>
                ) : c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 5 }).map((_, i) => (
                <tr key={`sk-${i}`} className="h-[52px] border-b border-border last:border-b-0">
                  {columns.map((c) => (
                    <td key={c.key} className={cn('px-4', c.hideBelow === 'xl' && 'hidden xl:table-cell')}>
                      <Skeleton className="h-3" style={{ width: `${40 + ((i * 13 + c.key.length * 7) % 45)}%` }} />
                    </td>
                  ))}
                </tr>
              ))
            : null}

          {!loading && error ? (
            <tr>
              <td colSpan={columns.length} className="px-4">
                <div className="flex flex-col items-start gap-2 py-10">
                  <p className="text-[14px] font-medium text-text">The call list did not load.</p>
                  {onRetry ? (
                    <button
                      onClick={onRetry}
                      className="mt-1 h-8 rounded-[10px] border border-border bg-surface px-3 text-[13px] font-medium text-text transition-colors duration-[var(--dur-fast)] hover:bg-surface-2"
                    >
                      Retry
                    </button>
                  ) : null}
                </div>
              </td>
            </tr>
          ) : null}

          {!loading && !error && rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length}>{empty}</td>
            </tr>
          ) : null}

          {!loading && !error ? (
            <AnimatePresence initial={false}>
              {sortedRows.map((row) => (
                <motion.tr
                  key={row.id}
                  layout={!reduce ? 'position' : false}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: DUR.base, ease: EASE_OUT }}
                  onClick={onRowClick ? (e) => onRowClick(row, e) : undefined}
                  className={cn(
                    'group h-[52px] border-b border-border last:border-b-0',
                    'transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[color-mix(in_srgb,var(--text)_3%,var(--surface))]',
                    onRowClick && 'cursor-pointer',
                    highlightId === row.id && 'bg-[var(--accent-tint)]',
                    rowClassName?.(row),
                  )}
                >
                  {columns.map((c, ci) => (
                    <td
                      key={c.key}
                      className={cn(
                        'relative px-4 text-[13px] text-text',
                        c.align === 'right' && 'text-right',
                        c.hideBelow === 'xl' && 'hidden xl:table-cell',
                        c.className,
                      )}
                    >
                      {rowAccent?.(row) && ci === 0 ? (
                        <span aria-hidden className="absolute left-0 top-0 h-full w-[2px] bg-accent/40" />
                      ) : null}
                      {c.render(row)}
                    </td>
                  ))}
                </motion.tr>
              ))}
            </AnimatePresence>
          ) : null}
        </tbody>
      </table>
    </div>
  )
}
