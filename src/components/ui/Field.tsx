import * as React from 'react'
import { cn } from '../../lib/cn'

export interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string
  hideLabel?: boolean
  error?: string
  hint?: string
  trailing?: React.ReactNode
  leading?: React.ReactNode
}

/** Input with a static (never floating) label above it. */
export const Field = React.forwardRef<HTMLInputElement, FieldProps>(function Field(
  { className, label, hideLabel, error, hint, trailing, leading, id, ...props },
  ref,
) {
  const autoId = React.useId()
  const inputId = id ?? autoId
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label
        htmlFor={inputId}
        className={cn(
          'text-[12px] leading-4 font-medium text-soft',
          hideLabel && 'sr-only',
        )}
      >
        {label}
      </label>
      <div className="relative">
        {leading ? (
          <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint [&>svg]:size-4">
            {leading}
          </span>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[14px] text-text shadow-[var(--shadow-hair)]',
            'placeholder:text-faint',
            'transition-[border-color,box-shadow] duration-[var(--dur-fast)] ease-[var(--ease-out)]',
            'hover:border-border-strong',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            'disabled:opacity-50',
            leading && 'pl-9',
            trailing && 'pr-10',
            error && 'border-[var(--danger-line)]',
          )}
          {...props}
        />
        {trailing ? <span className="absolute right-1.5 top-1/2 -translate-y-1/2">{trailing}</span> : null}
      </div>
      {hint && !error ? (
        <p id={`${inputId}-hint`} className="text-[12px] leading-4 text-soft">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${inputId}-error`}
          className="flex items-start gap-1.5 text-[12px] leading-4 text-danger animate-[fadeRise_200ms_var(--ease-out)] motion-reduce:animate-none"
        >
          {error}
        </p>
      ) : null}
    </div>
  )
})
