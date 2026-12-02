import * as React from 'react'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'destructive'
type Size = 'sm' | 'md' | 'lg'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  /** Label shown while loading, same width reserved. */
  loadingLabel?: string
  icon?: React.ReactNode
  full?: boolean
}

const base =
  'relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-medium select-none ' +
  'transition-[background-color,border-color,color,transform,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out)] ' +
  'active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

const variants: Record<Variant, string> = {
  primary:
    'bg-accent text-[var(--accent-contrast)] border border-transparent shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.15)] hover:bg-accent-hover',
  secondary:
    'bg-surface text-text border border-border shadow-[var(--shadow-hair)] hover:bg-surface-2 hover:border-border-strong',
  ghost: 'bg-transparent text-soft border border-transparent hover:bg-surface-2 hover:text-text',
  destructive:
    'bg-surface text-danger border border-border shadow-[var(--shadow-hair)] hover:bg-[var(--danger-tint)] hover:border-[var(--danger-line)]',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-9 px-3.5 text-[14px]',
  lg: 'h-11 px-5 text-[15px]',
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'secondary', size = 'md', loading, loadingLabel, icon, full, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(base, variants[variant], sizes[size], full && 'w-full', className)}
      {...props}
    >
      {/* Spinner replaces the label width-safely: children stay in flow, hidden */}
      <span className={cn('inline-flex items-center gap-2', loading && 'invisible')}>
        {icon ? (
          <span aria-hidden className="[&>svg]:size-4 shrink-0">
            {icon}
          </span>
        ) : null}
        {children}
      </span>
      {loading ? (
        <span className="absolute inset-0 grid place-items-center">
          <span className="inline-flex items-center gap-2">
            <Spinner />
            {loadingLabel ? <span>{loadingLabel}</span> : null}
          </span>
        </span>
      ) : null}
    </button>
  )
})

export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className={cn('size-4 animate-spin motion-reduce:animate-none', className)}
    >
      <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.6" />
      <path d="M8 1.8A6.2 6.2 0 0 1 14.2 8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
