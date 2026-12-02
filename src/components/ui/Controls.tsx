import { ChevronDown } from 'lucide-react'
import * as React from 'react'
import { cn } from '../../lib/cn'

interface Option<T extends string> {
  value: T
  label: string
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
  size = 'md',
}: {
  value: T
  onChange: (v: T) => void
  options: Option<T>[]
  label: string
  className?: string
  size?: 'sm' | 'md'
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-[10px] border border-border bg-surface-2 p-0.5',
        className,
      )}
    >
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative rounded-[8px] font-medium transition-colors duration-[var(--dur-base)] ease-[var(--ease-in-out)]',
              size === 'sm' ? 'h-6 px-2 text-[11px]' : 'h-7 px-2.5 text-[12px]',
              active
                ? 'bg-surface text-text shadow-[var(--shadow-hair)] border border-border'
                : 'text-soft hover:text-text border border-transparent',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/* ---------- Tabs with a sliding indicator ---------- */

export function Tabs<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T
  onChange: (v: T) => void
  options: (Option<T> & { count?: number })[]
  label: string
  className?: string
}) {
  const refs = React.useRef<Record<string, HTMLButtonElement | null>>({})
  const [indicator, setIndicator] = React.useState<{ left: number; width: number } | null>(null)

  React.useLayoutEffect(() => {
    const el = refs.current[value]
    if (!el) return
    const update = () => setIndicator({ left: el.offsetLeft, width: el.offsetWidth })
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [value, options.length])

  return (
    <div role="tablist" aria-label={label} className={cn('relative flex items-center gap-1 border-b border-border', className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[o.value] = el
            }}
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              const i = options.findIndex((x) => x.value === o.value)
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault()
                const next = options[(i + (e.key === 'ArrowRight' ? 1 : options.length - 1)) % options.length]!
                onChange(next.value)
                refs.current[next.value]?.focus()
              }
            }}
            className={cn(
              'relative -mb-px h-9 px-2.5 text-[13px] font-medium transition-colors duration-[var(--dur-fast)]',
              active ? 'text-text' : 'text-soft hover:text-text',
            )}
          >
            {o.label}
            {typeof o.count === 'number' ? (
              <span
                data-num
                className={cn(
                  'ml-1.5 rounded-[999px] border px-1.5 py-px text-[11px]',
                  active ? 'border-accent-line bg-accent-tint text-accent' : 'border-border text-faint',
                )}
              >
                {o.count}
              </span>
            ) : null}
          </button>
        )
      })}
      {indicator ? (
        <span
          aria-hidden
          className="absolute bottom-[-1px] h-[2px] rounded-[2px] bg-accent transition-[transform,width] duration-[var(--dur-base)] ease-[var(--ease-in-out)]"
          style={{ width: indicator.width, transform: `translateX(${indicator.left}px)` }}
        />
      ) : null}
    </div>
  )
}

/* ---------- Tiny select (native, styled) ---------- */

export function Select<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
  id,
}: {
  value: T
  onChange: (v: T) => void
  options: Option<T>[]
  label: string
  className?: string
  id?: string
}) {
  return (
    <div className={cn('relative', className)}>
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className={cn(
          'h-9 w-full appearance-none rounded-[10px] border border-border bg-surface pl-3 pr-8 text-[13px] text-text shadow-[var(--shadow-hair)]',
          'hover:border-border-strong transition-colors duration-[var(--dur-fast)]',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        )}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-faint" strokeWidth={1.5} />
    </div>
  )
}
